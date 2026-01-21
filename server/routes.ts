import type { Express } from "express";
import { execFile } from "child_process";

function parseCsvTasklist(output: string): Set<string> {
  const set = new Set<string>();
  const lines = output.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (!line.startsWith('"')) continue;
    const cols = line.split('","').map(s => s.replace(/^"|"$/g, ""));
    const image = (cols[0] || "").trim().toLowerCase();
    if (image) set.add(image);
  }
  return set;
}

export function registerRoutes(app: Express) {
  app.get("/api/health", (_req, res) => res.json({ ok: true }));

  app.get("/api/system/process-status", (req, res) => {
    const raw = String(req.query.names || "");
    const names = raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    if (names.length === 0) return res.json({});

    if (process.platform !== "win32") {
      const out: Record<string, boolean> = {};
      for (const n of names) out[n] = false;
      return res.json(out);
    }

    execFile(
      "tasklist",
      ["/FO", "CSV", "/NH"],
      { windowsHide: true, maxBuffer: 10 * 1024 * 1024 },
      (err, stdout) => {
        const out: Record<string, boolean> = {};
        if (err) {
          for (const n of names) out[n] = false;
          return res.json(out);
        }

        const running = parseCsvTasklist(String(stdout));
        for (const n of names) {
          const withExe = n.endsWith(".exe") ? n : `${n}.exe`;
          out[n] = running.has(n) || running.has(withExe);
        }
        res.json(out);
      }
    );
  });

  // Attempt to launch apps by executable name.
  // This is intentionally conservative: only allows simple exe names, no args.
  app.post("/api/system/launch", (req, res) => {
    const targetsRaw: unknown = req.body?.targets;
    const targets = Array.isArray(targetsRaw) ? targetsRaw.map(String) : [];

    const results: Record<string, { ok: boolean; error?: string }> = {};
    if (targets.length === 0) return res.json({ ok: false, results, error: "no_targets" });

    if (process.platform !== "win32") {
      for (const t of targets) results[t] = { ok: false, error: "unsupported_platform" };
      return res.json({ ok: false, results, error: "unsupported_platform" });
    }

    // strict allow-list pattern: basename only
    const SAFE = /^[a-z0-9][a-z0-9._-]*$/i;

    let pending = targets.length;
    for (const raw of targets) {
      const t = (raw || "").trim();
      if (!t || t.length > 128 || !SAFE.test(t)) {
        results[raw] = { ok: false, error: "invalid_target" };
        if (--pending === 0) return res.json({ ok: true, results });
        continue;
      }

      // Ensure .exe extension for the common case.
      const exe = t.toLowerCase().endsWith(".exe") ? t : `${t}.exe`;

      try {
        // Use cmd's `start` so Windows can resolve App Paths/shortcuts.
        const child = spawn("cmd.exe", ["/c", "start", "", exe], {
          windowsHide: true,
          stdio: "ignore",
          detached: true,
        });
        child.unref();
        results[raw] = { ok: true };
      } catch (e: any) {
        results[raw] = { ok: false, error: e?.message || "launch_failed" };
      }

      if (--pending === 0) return res.json({ ok: true, results });
    }
  });
}
