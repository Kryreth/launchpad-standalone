const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn, execFile } = require("child_process");
const { createServer } = require("http");
const Database = require("better-sqlite3");

// --- Shared StreamDachi DB (syncs pinned apps/websites between StreamDachi + standalone LaunchPad) ---

let __streamdachiDb = null;

function resolveStreamDachiDbPath() {
  // Prefer explicit override if present
  const override = String(process.env.STREAMDACHI_DB_PATH || "").trim();
  const candidates = [
    override || null,
    // Standard monorepo layout: StreamDachi/launchpad/server -> StreamDachi/streamdachi/DATABASE/streamdachi.db
    path.resolve(__dirname, "..", "..", "streamdachi", "DATABASE", "streamdachi.db"),
    // Fallbacks
    path.resolve(process.cwd(), "DATABASE", "streamdachi.db"),
    path.resolve(__dirname, "..", "DATABASE", "streamdachi.db"),
  ].filter(Boolean);

  for (const p of candidates) {
    if (fileExists(p)) return p;
  }
  // If none exist yet, create at the most likely location.
  return candidates[0];
}

function ensureLaunchpadItemsTable(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS launchpad_items (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      name TEXT NOT NULL,
      folder TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '',
      url TEXT,
      download_url TEXT,
      homepage_url TEXT,
      install_url TEXT,
      process_names_json TEXT,
      exe_path TEXT,
      icon_url TEXT,
      status_ignore INTEGER NOT NULL DEFAULT 0,
      args_json TEXT,
      working_dir TEXT,
      website_open INTEGER NOT NULL DEFAULT 0,
      website_open_updated_at INTEGER NOT NULL DEFAULT 0,
      selected_dashboard INTEGER NOT NULL DEFAULT 0,
      selected_download INTEGER NOT NULL DEFAULT 0,
      selected_website INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL DEFAULT 0
    );
  `);

  // Add any missing columns for older DBs.
  const cols = new Set(
    db.prepare("PRAGMA table_info(launchpad_items);").all().map((r) => String(r.name || ""))
  );
  const addCol = (name, ddl) => {
    if (!cols.has(name)) {
      try {
        db.exec(`ALTER TABLE launchpad_items ADD COLUMN ${ddl};`);
      } catch {
        // ignore
      }
    }
  };

  addCol("exe_path", "exe_path TEXT");
  addCol("icon_url", "icon_url TEXT");
  addCol("status_ignore", "status_ignore INTEGER NOT NULL DEFAULT 0");
  addCol("args_json", "args_json TEXT");
  addCol("working_dir", "working_dir TEXT");
  addCol("website_open", "website_open INTEGER NOT NULL DEFAULT 0");
  addCol("website_open_updated_at", "website_open_updated_at INTEGER NOT NULL DEFAULT 0");
}


function getStreamDachiDb() {
  if (__streamdachiDb) return __streamdachiDb;

  const dbPath = resolveStreamDachiDbPath();
  if (!dbPath) return null;

  try {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  } catch {
    // ignore
  }

  try {
    __streamdachiDb = new Database(dbPath);
    try {
      __streamdachiDb.pragma("journal_mode = WAL");
    } catch {
      // ignore
    }
    try {
      __streamdachiDb.pragma("foreign_keys = OFF");
    } catch {
      // ignore
    }
    ensureLaunchpadItemsTable(__streamdachiDb);
    return __streamdachiDb;
  } catch {
    __streamdachiDb = null;
    return null;
  }
}
function getDb() {
  return getStreamDachiDb();
}


function stripKey(k) {
  return String(k || "").replace(/^app:/, "").replace(/^web:/, "");
}
function toAppKey(k) {
  return `app:${stripKey(k)}`;
}
function toWebKey(k) {
  return `web:${stripKey(k)}`;
}

function syncManifestToDb(manifest) {
  const db = getStreamDachiDb();
  if (!db) return;

  const upsert = db.prepare(`
    INSERT INTO launchpad_items (
      id, kind, name, folder, category, url, download_url, homepage_url, install_url, process_names_json, updated_at
    ) VALUES (
      @id, @kind, @name, @folder, @category, @url, @download_url, @homepage_url, @install_url, @process_names_json, @updated_at
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      folder = excluded.folder,
      category = excluded.category,
      url = excluded.url,
      download_url = excluded.download_url,
      homepage_url = excluded.homepage_url,
      install_url = excluded.install_url,
      process_names_json = excluded.process_names_json,
      updated_at = excluded.updated_at;
  `);

  const now = Date.now();
  const apps = Array.isArray(manifest?.apps) ? manifest.apps : [];

  const rows = [];
  for (const a of apps) {
    const kind = String(a?.kind || "app");
    if (kind === "website") {
      const id = toWebKey(a?.id);
      const url = a?.url || a?.homepageUrl || a?.launchProtocolUrl || null;
      rows.push({
        id,
        kind: "website",
        name: String(a?.name || a?.id || "Website"),
        folder: String(a?.websiteGroup || a?.folder || ""),
        category: "Websites",
        url,
        download_url: null,
        homepage_url: url,
        install_url: null,
        process_names_json: null,
        updated_at: now,
      });
    } else {
      const id = toAppKey(a?.id);
      rows.push({
        id,
        kind: "app",
        name: String(a?.name || a?.id || "App"),
        folder: String(a?.folder || ""),
        category: String(a?.category || ""),
        url: a?.launchProtocolUrl || a?.homepageUrl || null,
        download_url: a?.downloadUrl || null,
        homepage_url: a?.homepageUrl || null,
        install_url: a?.installUrl || null,
        process_names_json: Array.isArray(a?.processNames) ? JSON.stringify(a.processNames) : null,
        updated_at: now,
      });
    }
  }

  try {
    db.transaction(() => {
      for (const r of rows) upsert.run(r);
    })();
  } catch {
    // ignore (best-effort)
  }
}

function loadJsonFile(p) {
  try {
    const raw = fs.readFileSync(p, "utf-8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function fileExists(p) {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

function expandEnvVars(p) {
  return String(p).replace(/%([^%]+)%/g, (_m, key) => process.env[key] || `%${key}%`);
}

function resolveWindowsShortcutTarget(lnkPath) {
  return new Promise((resolve) => {
    if (process.platform !== "win32") return resolve(null);
    if (!fileExists(lnkPath)) return resolve(null);

    // Use Windows Script Host COM via PowerShell to resolve .lnk target.
    const ps = [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      `(New-Object -ComObject WScript.Shell).CreateShortcut('${String(lnkPath).replace(/'/g, "''")}').TargetPath`,
    ];

    execFile("powershell.exe", ps, { windowsHide: true }, (err, stdout) => {
      if (err) return resolve(null);
      const out = String(stdout || "").trim();
      resolve(out || null);
    });
  });
}

async function resolveManifestPath() {
  const launchpadDir = path.resolve(__dirname, "..", "launchpad");

  // 1) Explicit path override (plain text)
  const pathFile = path.join(launchpadDir, "manifest.path");
  if (fileExists(pathFile)) {
    try {
      const raw = String(fs.readFileSync(pathFile, "utf-8")).trim();
      if (raw) {
        const maybe = raw.endsWith(".json") ? raw : path.join(raw, "manifest.json");
        if (fileExists(maybe)) return maybe;
      }
    } catch {
      // ignore
    }
  }

  // 2) Shortcut override (manifest.lnk -> file or folder)
  const lnk = path.join(launchpadDir, "manifest.lnk");
  const target = await resolveWindowsShortcutTarget(lnk);
  if (target) {
    const maybe = target.toLowerCase().endsWith(".json") ? target : path.join(target, "manifest.json");
    if (fileExists(maybe)) return maybe;
  }

  // 3) Default bundled manifest.json
  const builtIn = path.join(launchpadDir, "manifest.json");
  if (fileExists(builtIn)) return builtIn;

  return null;
}

function parseCsvTasklist(output) {
  const set = new Set();
  const lines = String(output)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    if (!line.startsWith('"')) continue;
    const cols = line.split('","').map((s) => s.replace(/^"|"$/g, ""));
    const image = (cols[0] || "").trim().toLowerCase();
    if (image) set.add(image);
  }
  return set;
}

function tryStartCmd(target) {
  return new Promise((resolve, reject) => {
    // cmd /c start "" "target"
    execFile("cmd.exe", ["/c", "start", "", target], { windowsHide: true }, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

async function launchOne(appDef) {
  if (os.platform() !== "win32") {
    return { ok: false, reason: "unsupported_platform" };
  }

  const protocol = String(appDef?.launchProtocolUrl || "").trim();
  if (protocol) {
    try {
      await tryStartCmd(protocol);
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: "protocol_launch_failed" };
    }
  }

  const candidates = Array.isArray(appDef?.launchExeCandidates) ? appDef.launchExeCandidates : [];
  for (const c of candidates) {
    const expanded = expandEnvVars(String(c || "").trim());
    if (!expanded) continue;
    if (fileExists(expanded)) {
      try {
        await tryStartCmd(expanded);
        return { ok: true };
      } catch {
        // continue
      }
    }
  }

  // Fallback: try processNames as exe names (App Paths / PATH)
  const procs = Array.isArray(appDef?.processNames) ? appDef.processNames : [];
  for (const n of procs) {
    const exe = String(n || "").trim();
    if (!exe) continue;
    try {
      await tryStartCmd(exe);
      return { ok: true };
    } catch {
      // continue
    }
  }

  return { ok: false, reason: "no_launch_handler" };
}

function registerRoutes(app) {
  // health endpoint used by debug bats and external checks
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "launchpad" });
  });

  // Process running status (Windows tasklist)
  app.get("/api/system/process-status", (req, res) => {
    const raw = String(req.query.names || "");
    const names = raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const out = {};
    if (names.length === 0) return res.json({ ok: true, statuses: out });

    if (process.platform !== "win32") {
      for (const n of names) out[n] = false;
      return res.json({ ok: true, statuses: out });
    }

    execFile("tasklist", ["/FO", "CSV", "/NH"], { windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, (err, stdout) => {
      const running = err ? new Set() : parseCsvTasklist(stdout);
      for (const n of names) {
        const withExe = n.endsWith(".exe") ? n : `${n}.exe`;
        out[n] = running.has(n) || running.has(withExe);
      }
      res.json({ ok: true, statuses: out });
    });
  });

  // Manifest (supports bundled manifest + manifest.lnk override)
  app.get("/api/launchpad/manifest", async (_req, res) => {
    const manifestPath = await resolveManifestPath();
    if (!manifestPath) return res.status(404).json({ error: "manifest_not_found" });
    const manifest = loadJsonFile(manifestPath);
    if (!manifest) return res.status(404).json({ error: "manifest_invalid" });

    // Best-effort: persist the full library into StreamDachi DB so both apps stay in sync.
    try {
      syncManifestToDb(manifest);
    } catch {
      // ignore
    }

    res.json(manifest);
  });

  // Open a URL in the user's default browser (used by Websites + downloads links)
  app.post("/api/launchpad/open-url", (req, res) => {
    try {
      const { url } = req.body || {};
      if (!url || typeof url !== "string") {
        return res.status(400).json({ error: "missing_url" });
      }

      // Windows default browser open
      spawn("cmd", ["/c", "start", "", url], {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      }).unref();

      return res.json({ ok: true });
    } catch (e) {
      return res.status(500).json({ error: "open_failed" });
    }
  });

  // Persist LaunchPad selections to the shared StreamDachi DB
  
// Receives browser tab URL reports (from the LaunchPad tab-scan extension).
// Enables website widgets to show online/offline based on ANY open tab in ANY window.
app.options("/api/launchpad/browser-tabs/report", (req, res) => {
  const origin = String((req && req.headers && req.headers.origin) || "*");
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Max-Age", "600");
  return res.status(204).end();
});

app.post("/api/launchpad/browser-tabs/report", (req, res) => {
  try {
    const origin = String((req && req.headers && req.headers.origin) || "*");
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const urlsRaw = Array.isArray(body.urls) ? body.urls : [];
    const urls = urlsRaw.map((u) => String(u || "").trim()).filter(Boolean).slice(0, 2000);

    const normalizeHost = (h) => String(h || "").trim().toLowerCase().replace(/^www\./, "");
    const openHosts = new Set();
    for (const u of urls) {
      try {
        const host = normalizeHost(new URL(u).hostname);
        if (host) openHosts.add(host);
      } catch {
        // ignore
      }
    }

    const hasTwitterish = (() => {
      for (const h of openHosts) {
        if (h === "twitter.com" || h.endsWith(".twitter.com")) return true;
        if (h === "x.com" || h.endsWith(".x.com")) return true;
      }
      return false;
    })();

    const db = getStreamDachiDb();
    if (!db) return res.status(503).json({ ok: false, error: "db_unavailable" });
    ensureLaunchpadItemsTable(db);

    const websites = db
      .prepare("SELECT id, url, homepage_url FROM launchpad_items WHERE kind = 'website'")
      .all();

    const openIds = [];
    for (const w of websites) {
      const targetRaw = String(w.url || w.homepage_url || "").trim();
      if (!targetRaw) continue;

      let targetHost = "";
      try {
        targetHost = normalizeHost(new URL(targetRaw).hostname);
      } catch {
        try {
          targetHost = normalizeHost(new URL(`https://${targetRaw}`).hostname);
        } catch {
          targetHost = "";
        }
      }
      if (!targetHost) continue;

      const isTwitterishTarget =
        targetHost === "twitter.com" ||
        targetHost.endsWith(".twitter.com") ||
        targetHost === "x.com" ||
        targetHost.endsWith(".x.com");

      let match = false;
      if (isTwitterishTarget) {
        match = hasTwitterish;
      } else {
        for (const h of openHosts) {
          if (h === targetHost || h.endsWith(`.${targetHost}`) || targetHost.endsWith(`.${h}`)) {
            match = true;
            break;
          }
        }
      }

      if (match) openIds.push(String(w.id));
    }

    const now = Date.now();

    db.prepare("UPDATE launchpad_items SET website_open = 0, website_open_updated_at = ? WHERE kind = 'website'").run(now);

    if (openIds.length > 0) {
      const placeholders = openIds.map(() => "?").join(",");
      db.prepare(
        `UPDATE launchpad_items SET website_open = 1, website_open_updated_at = ? WHERE kind = 'website' AND id IN (${placeholders})`
      ).run(now, ...openIds);
    }

    return res.json({ ok: true, openIds, count: openIds.length });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "browser_tabs_report_failed" });
  }
});

app.get("/api/launchpad/options/state", (_req, res) => {
    try {
      const db = getStreamDachiDb();
      if (!db) return res.json({ dashboard: {}, download: {}, websites: {} });

      ensureLaunchpadItemsTable(db);
      const rows = db
        .prepare(
          "SELECT id, kind, selected_dashboard as sd, selected_download as sdl, selected_website as sw FROM launchpad_items"
        )
        .all();

      const dashboard = {};
      const download = {};
      const websites = {};

      for (const r of rows) {
        const key = stripKey(r.id);
        const kind = String(r.kind || "app");

        if (kind === "website") {
          if (r.sw === 1 || r.sd === 1) websites[key] = true;
          if (r.sd === 1) dashboard[key] = true;
        } else {
          if (r.sd === 1) dashboard[key] = true;
          if (r.sdl === 1) download[key] = true;
        }
      }

      return res.json({ dashboard, download, websites });
    } catch {
      return res.json({ dashboard: {}, download: {}, websites: {} });
    }
  });

  
app.post("/api/launchpad/options/state", (req, res) => {
  try {
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};

    const hasDashboard =
      Object.prototype.hasOwnProperty.call(body, "dashboard") ||
      Object.prototype.hasOwnProperty.call(body, "dash");
    const hasDownload =
      Object.prototype.hasOwnProperty.call(body, "download") ||
      Object.prototype.hasOwnProperty.call(body, "downloads");
    const hasWebsites =
      Object.prototype.hasOwnProperty.call(body, "websites") ||
      Object.prototype.hasOwnProperty.call(body, "website") ||
      Object.prototype.hasOwnProperty.call(body, "web");

    const dashboardRaw = hasDashboard ? body.dashboard ?? body.dash : undefined;
    const downloadRaw = hasDownload ? body.download ?? body.downloads : undefined;
    const websitesRaw = hasWebsites ? body.websites ?? body.website ?? body.web : undefined;

    const dashboard = dashboardRaw && typeof dashboardRaw === "object" && !Array.isArray(dashboardRaw) ? dashboardRaw : {};
    const download = downloadRaw && typeof downloadRaw === "object" && !Array.isArray(downloadRaw) ? downloadRaw : {};
    const websites = websitesRaw && typeof websitesRaw === "object" && !Array.isArray(websitesRaw) ? websitesRaw : {};

	    const dashIds = Object.keys(dashboard)
	      .filter((k) => dashboard[k])
	      .map(toAppKey);
	    const downloadIds = Object.keys(download)
	      .filter((k) => download[k])
	      .map(toAppKey);
	    const webIds = Object.keys(websites)
	      .filter((k) => websites[k])
	      .map(toWebKey);

    const db = getDb();
    if (!db) return res.status(503).json({ ok: false, error: "db_unavailable" });
    ensureLaunchpadItemsTable(db);

    db.transaction(() => {
      // IMPORTANT: do NOT wipe selections for groups that were not provided in the payload.
      // OBS Scanner + LaunchPad + StreamDachi all talk to the same DB; partial updates would otherwise clear everything.

      if (hasDashboard) {
        db.prepare("UPDATE launchpad_items SET selected_dashboard = 0 WHERE kind = 'app'").run();
        if (dashIds.length > 0) {
          const placeholders = dashIds.map(() => "?").join(",");
          db.prepare(
            `UPDATE launchpad_items SET selected_dashboard = 1 WHERE kind = 'app' AND id IN (${placeholders})`
          ).run(...dashIds);
        }
      }

      if (hasDownload) {
        db.prepare("UPDATE launchpad_items SET selected_download = 0 WHERE kind = 'app'").run();
        if (downloadIds.length > 0) {
          const placeholders = downloadIds.map(() => "?").join(",");
          db.prepare(
            `UPDATE launchpad_items SET selected_download = 1 WHERE kind = 'app' AND id IN (${placeholders})`
          ).run(...downloadIds);
        }
      }

      if (hasWebsites) {
        db.prepare(
          "UPDATE launchpad_items SET selected_website = 0, selected_dashboard = 0 WHERE kind = 'website'"
        ).run();
        if (webIds.length > 0) {
          const placeholders = webIds.map(() => "?").join(",");
          db.prepare(
            `UPDATE launchpad_items SET selected_website = 1, selected_dashboard = 1 WHERE kind = 'website' AND id IN (${placeholders})`
          ).run(...webIds);
        }
      }
    })();

    return res.json({ ok: true });
  } catch (e) {
    console.error("[LaunchPad] persist state failed", e);
    return res.status(500).json({ ok: false, error: "persist_failed" });
  }
});

  // Convenience sync endpoint (re-reads manifest and upserts into DB)
  app.post("/api/launchpad/options/sync", async (_req, res) => {
    try {
      const manifestPath = await resolveManifestPath();
      if (!manifestPath) return res.status(404).json({ ok: false, error: "manifest_not_found" });
      const manifest = loadJsonFile(manifestPath);
      if (!manifest) return res.status(400).json({ ok: false, error: "manifest_invalid" });
      syncManifestToDb(manifest);
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ ok: false, error: "sync_failed" });
    }
  });

  // Read-only helper: pinned websites list
  app.get("/api/launchpad/pinned-websites", (_req, res) => {
    try {
      const db = getStreamDachiDb();
      if (!db) return res.json([]);
      ensureLaunchpadItemsTable(db);

      const rows = db
        .prepare(
          "SELECT id, name, folder, url, homepage_url FROM launchpad_items WHERE kind = 'website' AND (selected_website = 1 OR selected_dashboard = 1)"
        )
        .all();

      return res.json(
        rows.map((r) => ({
          id: stripKey(r.id),
          name: r.name,
          websiteGroup: r.folder,
          url: r.url || r.homepage_url,
        }))
      );
    } catch {
      return res.json([]);
    }
  });

  // Launch selected apps from manifest objects
  app.post("/api/launchpad/launch", async (req, res) => {
    try {
      const apps = Array.isArray(req.body?.apps) ? req.body.apps : [];
      if (apps.length === 0) return res.status(400).json({ error: "missing_apps" });

      const launched = [];
      const failed = [];

      for (const a of apps) {
        const r = await launchOne(a);
        if (r.ok) launched.push(a.id || a.name || "unknown");
        else failed.push({ id: a.id, name: a.name, reason: r.reason });
      }

      res.json({ launched, failed });
    } catch (e) {
      res.status(500).json({ error: "launch_failed" });
    }
  });

  // Optional remote manifest resolver (client passes URL)
  app.post("/api/launchpad/resolve", async (req, res) => {
    try {
      const url = String(req.body?.url || "").trim();
      if (!url) return res.status(400).json({ error: "missing_url" });
      const r = await fetch(url, { redirect: "follow" });
      if (!r.ok) return res.status(400).json({ error: "fetch_failed", status: r.status });
      const json = await r.json();
      res.json(json);
    } catch {
      res.status(500).json({ error: "resolve_failed" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

module.exports = { registerRoutes };
