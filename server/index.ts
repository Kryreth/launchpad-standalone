import express from "express";
import http from "http";
import os from "os";
import path from "path";
import { execFile } from "child_process";
import fs from "fs";
import { setupVite, serveStatic, log } from "./vite";
import Database from "better-sqlite3";

type ManifestApp = {
  id: string;
  name: string;
  downloadUrl: string;
  homepageUrl?: string;
  categories?: string[];
  version?: string;
  description?: string;
  processNames?: string[];
  launchProtocolUrl?: string;
  launchExeCandidates?: string[];
  launchExeSearchPaths?: string[];
};

// --- Shared StreamDachi DB (syncs pinned apps/websites between StreamDachi + standalone LaunchPad) ---

let __streamdachiDb: any | null = null;

function resolveStreamDachiDbPath(): string {
  const override = String(process.env.STREAMDACHI_DB_PATH || "").trim();
  const candidates = [
    override || null,
    // StreamDachi/launchpad -> StreamDachi/streamdachi/DATABASE/streamdachi.db
    path.resolve(process.cwd(), "..", "streamdachi", "DATABASE", "streamdachi.db"),
    path.resolve(process.cwd(), "DATABASE", "streamdachi.db"),
  ].filter(Boolean) as string[];

  for (const p of candidates) {
    try {
      fs.accessSync(p);
      return p;
    } catch {
      // ignore
    }
  }

  return candidates[0];
}

function ensureLaunchpadItemsTable(db: any) {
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
      selected_dashboard INTEGER NOT NULL DEFAULT 0,
      selected_download INTEGER NOT NULL DEFAULT 0,
      selected_website INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL DEFAULT 0
    );
  `);
}

function getStreamDachiDb(): any | null {
  if (__streamdachiDb) return __streamdachiDb;
  const dbPath = resolveStreamDachiDbPath();
  if (!dbPath) return null;

  try {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  } catch {
    // ignore
  }

  try {
    __streamdachiDb = new (Database as any)(dbPath);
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

function stripKey(k: string): string {
  return String(k || "").replace(/^app:/, "").replace(/^web:/, "");
}
function toAppKey(k: string): string {
  return `app:${stripKey(k)}`;
}
function toWebKey(k: string): string {
  return `web:${stripKey(k)}`;
}

function syncManifestToDb(manifest: any) {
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
  const rows: any[] = [];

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
    // ignore
  }
}

const DEFAULT_PORT = 5100;
const PORT = Number(process.env.PORT || DEFAULT_PORT);

const app = express();

// Serve the local LaunchPad library folder (launchpad/manifest.json, per-app files)
// so the UI can load it without GitHub while testing.
app.use("/launchpad", express.static(path.resolve(process.cwd(), "launchpad")));

app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));

// Basic health checks (used by Electron splash/boot)
app.get("/health", (_req, res) => res.status(200).send("ok"));
app.get("/api/health", (_req, res) => res.json({ ok: true }));

// --------- LaunchPad manifest ---------
app.get("/api/launchpad/manifest", (_req, res) => {
  try {
    const manifestPath = path.resolve(process.cwd(), "launchpad", "manifest.json");
    const raw = fs.readFileSync(manifestPath, "utf-8");
    const json = JSON.parse(raw);
    // best-effort: keep all apps/websites in the shared StreamDachi DB
    try {
      syncManifestToDb(json);
    } catch {
      // ignore
    }
    res.json(json);
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message ? String(err.message) : String(err) });
  }
});

// --------- LaunchPad pinned state (shared StreamDachi DB) ---------
app.get("/api/launchpad/options/state", (_req, res) => {
  try {
    const db = getStreamDachiDb();
    if (!db) return res.json({ dashboard: {}, download: {}, websites: {} });

    const rows: any[] = db
      .prepare(
        "SELECT id, kind, selected_dashboard as selectedDashboard, selected_download as selectedDownload, selected_website as selectedWebsite FROM launchpad_items"
      )
      .all();

    const dashboard: Record<string, boolean> = {};
    const download: Record<string, boolean> = {};
    const websites: Record<string, boolean> = {};

    for (const r of rows) {
      const key = stripKey(String(r.id));
      if (r.kind === "app") {
        if (Number(r.selectedDashboard) === 1) dashboard[key] = true;
        if (Number(r.selectedDownload) === 1) download[key] = true;
      } else if (r.kind === "website") {
        if (Number(r.selectedWebsite) === 1 || Number(r.selectedDashboard) === 1) websites[key] = true;
        if (Number(r.selectedDashboard) === 1) dashboard[key] = true;
      }
    }

    res.json({ dashboard, download, websites });
  } catch {
    res.json({ dashboard: {}, download: {}, websites: {} });
  }
});


app.post("/api/launchpad/options/state", (req, res) => {
  try {
    const db = getDb();
    if (!db) return res.status(503).json({ ok: false, error: "db_unavailable" });
    ensureLaunchpadItemsTable(db);

    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body) ? (req.body as any) : {};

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

    const dashboardRaw = hasDashboard ? (body.dashboard ?? body.dash) : undefined;
    const downloadRaw = hasDownload ? (body.download ?? body.downloads) : undefined;
    const websitesRaw = hasWebsites ? (body.websites ?? body.website ?? body.web) : undefined;

    const dashboard =
      dashboardRaw && typeof dashboardRaw === "object" && !Array.isArray(dashboardRaw)
        ? (dashboardRaw as Record<string, boolean>)
        : {};
    const download =
      downloadRaw && typeof downloadRaw === "object" && !Array.isArray(downloadRaw)
        ? (downloadRaw as Record<string, boolean>)
        : {};
    const websites =
      websitesRaw && typeof websitesRaw === "object" && !Array.isArray(websitesRaw)
        ? (websitesRaw as Record<string, boolean>)
        : {};

    const dashIds = Object.keys(dashboard)
      .filter((k) => dashboard[k])
      .map(normalizeAppId);
    const downloadIds = Object.keys(download)
      .filter((k) => download[k])
      .map(normalizeAppId);
    const webIds = Object.keys(websites)
      .filter((k) => websites[k])
      .map(normalizeWebId);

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

app.post("/api/launchpad/options/sync", (_req, res) => {
  try {
    const manifestPath = path.resolve(process.cwd(), "launchpad", "manifest.json");
    const raw = fs.readFileSync(manifestPath, "utf-8");
    const json = JSON.parse(raw);
    syncManifestToDb(json);
    res.json({ ok: true });
  } catch {
    res.json({ ok: false });
  }
});

app.get("/api/launchpad/pinned-websites", (_req, res) => {
  try {
    const db = getStreamDachiDb();
    if (!db) return res.json({ ok: true, websites: [] });
    const rows: any[] = db
      .prepare(
        "SELECT id, name, url, homepage_url as homepageUrl FROM launchpad_items WHERE kind='website' AND (selected_website=1 OR selected_dashboard=1)"
      )
      .all();
    res.json({ ok: true, websites: rows.map((r) => ({ ...r, id: stripKey(String(r.id)) })) });
  } catch {
    res.json({ ok: true, websites: [] });
  }
});


function writePortFile(port: number) {
  try {
    const p = path.resolve(process.cwd(), ".launchpad-port");
    fs.writeFileSync(p, String(port), "utf8");
  } catch {
    // ignore
  }
}

function listenWithFallback(server: http.Server, startPort: number, maxTries = 50): Promise<number> {
  return new Promise((resolve, reject) => {
    let port = Number(startPort);
    let tries = 0;

    const onError = (err: any) => {
      if (err && err.code === "EADDRINUSE" && tries < maxTries) {
        tries += 1;
        const prev = port;
        port += 1;
        log(`Port ${prev} is already in use. Trying ${port}...`);
        try {
          server.close(() => server.listen(port, "0.0.0.0"));
        } catch {
          server.listen(port, "0.0.0.0");
        }
        return;
      }
      reject(err);
    };

    server.once("error", onError);
    server.listen(port, "0.0.0.0", () => {
      server.removeListener("error", onError);
      writePortFile(port);
      log(`serving on port ${port}`);
      resolve(port);
    });
  });
}

// --------- Process status ---------
let lastTasklistAt = 0;
let lastTasklistSet: Set<string> | null = null;

function execFileAsync(file: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(Object.assign(err, { stdout, stderr }));
      resolve({ stdout: String(stdout ?? ""), stderr: String(stderr ?? "") });
    });
  });
}

async function getRunningProcessSet(): Promise<Set<string>> {
  const now = Date.now();
  if (lastTasklistSet && now - lastTasklistAt < 1500) return lastTasklistSet;

  // Windows-only for now (LaunchPad target)
  if (os.platform() !== "win32") {
    lastTasklistSet = new Set();
    lastTasklistAt = now;
    return lastTasklistSet;
  }

  // CSV output is stable + easy to parse
  const { stdout } = await execFileAsync("tasklist", ["/FO", "CSV", "/NH"]);
  const set = new Set<string>();

  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    // "Image Name","PID",...
    const m = line.match(/^"([^"]+)"/);
    if (!m) continue;
    set.add(m[1].toLowerCase());
  }

  lastTasklistSet = set;
  lastTasklistAt = now;
  return set;
}

app.get("/api/system/process-status", async (req, res) => {
  try {
    const namesParam = String(req.query.names ?? "");
    const names = namesParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const running = await getRunningProcessSet();
    const status: Record<string, boolean> = {};

    for (const n of names) {
      status[n] = running.has(n.toLowerCase());
    }

    res.json({ ok: true, statuses: status });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message ? String(err.message) : String(err) });
  }
});

// --------- Launch apps (best-effort) ---------
function expandEnvVars(p: string): string {
  return p.replace(/%([^%]+)%/g, (_, key) => process.env[key] ?? `%${key}%`);
}

function normalizeExeName(exe: string): string {
  const x = exe.trim();
  if (!x) return x;
  return x.toLowerCase().endsWith(".exe") ? x : `${x}.exe`;
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await import("fs/promises").then((fs) => fs.access(p));
    return true;
  } catch {
    return false;
  }
}

async function tryLaunchWithCmdStart(target: string): Promise<void> {
  // cmd /c start "" "target"
  await execFileAsync("cmd", ["/c", "start", "", target]);
}

async function launchApp(appDef: ManifestApp): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (os.platform() !== "win32") {
    return { ok: false, reason: "Launching is currently supported on Windows only." };
  }

  // 1) Protocol handler (best when apps register a URI scheme)
  if (appDef.launchProtocolUrl) {
    try {
      await tryLaunchWithCmdStart(appDef.launchProtocolUrl);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, reason: `Protocol launch failed: ${err?.message ? String(err.message) : String(err)}` };
    }
  }

  const candidates = (appDef.launchExeCandidates ?? []).map(normalizeExeName).filter(Boolean);
  const searchRoots = (appDef.launchExeSearchPaths ?? []).map(expandEnvVars).filter(Boolean);

  // Add some common roots (best-effort, doesn't recurse)
  const commonRoots = [
    process.env.ProgramFiles,
    process.env["ProgramFiles(x86)"],
    process.env.LocalAppData,
    process.env.AppData,
  ].filter(Boolean) as string[];

  const roots = [...searchRoots, ...commonRoots];

  // 2) Try explicit common paths (root + exe)
  for (const exe of candidates) {
    for (const root of roots) {
      const p = path.join(root, exe);
      if (await fileExists(p)) {
        try {
          await tryLaunchWithCmdStart(p);
          return { ok: true };
        } catch (err: any) {
          // continue
        }
      }
    }
  }

  // 3) Try launching by exe name (relies on App Paths registry / PATH)
  for (const exe of candidates) {
    try {
      await tryLaunchWithCmdStart(exe);
      return { ok: true };
    } catch {
      // continue
    }
  }

  return {
    ok: false,
    reason:
      "No launch handler found. Add launchProtocolUrl or launchExeCandidates/launchExeSearchPaths in the manifest for this app.",
  };
}

app.post("/api/launchpad/launch", async (req, res) => {
  try {
    const apps = (req.body?.apps ?? []) as ManifestApp[];
    if (!Array.isArray(apps) || apps.length === 0) {
      return res.status(400).json({ ok: false, error: "Missing apps[]" });
    }

    const launched: string[] = [];
    const failed: Array<{ id?: string; name?: string; reason: string }> = [];

    for (const a of apps) {
      const r = await launchApp(a);
      if (r.ok) launched.push(a.id ?? a.name ?? "unknown");
      else failed.push({ id: a.id, name: a.name, reason: r.reason });
    }

    res.json({ launched, failed });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message ? String(err.message) : String(err) });
  }
});

async function start() {
  app.set("env", process.env.NODE_ENV || "development");

  const server = http.createServer(app);

  await setupVite(app, server);
  serveStatic(app);

  await listenWithFallback(server, PORT);
}

start().catch((err) => {
  console.error("[launchpad] Failed to start server:", err);
  process.exit(1);
});
