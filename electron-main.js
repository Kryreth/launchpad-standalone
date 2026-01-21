/* LaunchPad Standalone - Electron main
 * StreamDachi-style boot:
 *   splash -> ensure backend -> load UI -> close splash when renderer signals ready
 */

const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const http = require("http");
const { spawn, spawnSync } = require("child_process");

// __LP_KILLTREE__ Windows-safe backend kill (no orphan Node processes)
let __lpQuitting = false;

function __lpTaskkillTree(pid) {
  try {
    if (!pid) return;
    const p = Number(pid);
    if (!Number.isFinite(p) || p <= 0) return;

    if (process.platform === "win32") {
      try {
        const k = spawn("taskkill", ["/PID", String(p), "/T", "/F"], { stdio: "ignore", windowsHide: true });
        k.on?.("error", () => {});
      } catch {}
      return;
    }

    try { process.kill(p, "SIGTERM"); } catch {}
    setTimeout(() => { try { process.kill(p, "SIGKILL"); } catch {} }, 750).unref?.();
  } catch {
    // ignore
  }
}

function __lpHttpShutdown(port) {
  return new Promise((resolve) => {
    try {
      const req = http.request(
        { method: "POST", host: "127.0.0.1", port, path: "/__shutdown", timeout: 450 },
        (res) => { res.resume(); resolve(true); }
      );
      req.on("timeout", () => { try { req.destroy(); } catch {} resolve(false); });
      req.on("error", () => resolve(false));
      req.end();
    } catch {
      resolve(false);
    }
  });
}


const DEV = process.env.NODE_ENV === "development";
const BASE_PORT = Number(process.env.PORT || 5100);

let backendProcess = null;
let backendPort = BASE_PORT;

let mainWindow = null;
let splashWindow = null;
let rendererReady = false;

// --- small settings store (theme + return target) ---
function settingsPath() {
  return path.join(app.getPath("userData"), "settings.json");
}
function readSettings() {
  try {
    const raw = fs.readFileSync(settingsPath(), "utf-8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
}
function writeSettings(next) {
  try {
    fs.mkdirSync(app.getPath("userData"), { recursive: true });
    fs.writeFileSync(settingsPath(), JSON.stringify(next, null, 2), "utf-8");
  } catch {
    // ignore
  }
}

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 520,
    height: 360,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  splashWindow.loadFile(path.join(__dirname, "splash.html"));
}

function createMain(loadUrl) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    backgroundColor: "#05070c",
    title: "LaunchPad",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL(loadUrl);
  mainWindow.maximize();

  // Always open external links (websites) in the user's default browser, not inside Electron.
  // This prevents website clicks from spawning an Electron-controlled browser window.
  try {
    const baseUrl = (() => {
      try {
        return new URL(loadUrl);
      } catch {
        return null;
      }
    })();

    const shouldOpenExternal = (maybeUrl) => {
      try {
        const u = new URL(maybeUrl);
        const proto = u.protocol;
        if (proto === "http:" || proto === "https:") {
          // Allow the app's own origin (dev server) to behave normally.
          if (
            baseUrl &&
            (baseUrl.protocol === "http:" || baseUrl.protocol === "https:") &&
            u.origin === baseUrl.origin
          ) {
            return false;
          }
          return true;
        }

        // Common external protocols
        if (proto === "mailto:" || proto === "tel:") return true;

        return false;
      } catch {
        return false;
      }
    };

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (shouldOpenExternal(url)) {
        shell.openExternal(url);
        return { action: "deny" };
      }
      return { action: "allow" };
    });

    mainWindow.webContents.on("will-navigate", (event, url) => {
      if (shouldOpenExternal(url)) {
        event.preventDefault();
        shell.openExternal(url);
      }
    });
  } catch {
    // ignore
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  // Fail-safe: if renderer never notifies ready, still show after load.
  mainWindow.webContents.on("did-finish-load", () => {
    setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (!rendererReady) {
        mainWindow.show();
        if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
        splashWindow = null;
      }
    }, 750);
  });
}

function setUserDataDir() {
  // Keep LaunchPad userData isolated from StreamDachi
  const base = app.getPath("appData");
  app.setPath("userData", path.join(base, "LaunchPadStandalone"));
}

function probePort(port) {
  return new Promise((resolve) => {
    const req = http.get(
      { host: "127.0.0.1", port, path: "/health", timeout: 900 },
      (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      }
    );
    req.on("timeout", () => {
      try { req.destroy(); } catch {}
      resolve(false);
    });
    req.on("error", () => resolve(false));
  });
}

async function findRunningBackend(basePort, span = 25) {
  for (let p = basePort; p <= basePort + span; p++) {
    if (await probePort(p)) return p;
  }
  return null;
}

function startBackend() {
  if (!DEV) return;
  if (backendProcess) return;

  // Run the backend directly (avoid "npm run dev" split-brain).
  const nodeExe = process.env.LAUNCHPAD_NODE || "node";
  const entry =
    process.env.LAUNCHPAD_BACKEND_ENTRY ||
    path.join(__dirname, "server", "index.js");

  try {
    backendProcess = spawn(nodeExe, [entry], {
      cwd: __dirname,
      env: { ...process.env, NODE_ENV: "development", PORT: String(backendPort), LAUNCHPAD_PARENT_PID: String(process.pid) },
      stdio: "inherit",
      windowsHide: false,
    });

    backendProcess.on("error", (err) => {
      console.error("[launchpad] backend spawn error:", err);
    });

    backendProcess.on("exit", (code, signal) => {
      console.error(`[launchpad] backend exited (code=${code ?? "?"}, signal=${signal ?? "?"})`);
      backendProcess = null;
    });
  } catch (err) {
    console.error("[launchpad] startBackend failed:", err);
    backendProcess = null;
  }
}

async function waitForHealth(timeoutMs = 45000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await probePort(backendPort)) return true;

    // If the server bumped ports, detect it.
    const found = await findRunningBackend(BASE_PORT);
    if (found) {
      backendPort = found;
      return true;
    }

    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

// --- IPC: theme + return-to-streamdachi ---
ipcMain.on("renderer-ready", () => {
  rendererReady = true;
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.show();
  if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
  splashWindow = null;
});

ipcMain.handle("get-theme", async () => {
  const s = readSettings();
  return s.theme || "dark";
});

ipcMain.handle("set-theme", async (_evt, theme) => {
  const t = theme === "system" || theme === "light" || theme === "dark" ? theme : "dark";
  const s = readSettings();
  writeSettings({ ...s, theme: t });
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("theme-changed", t);
  }
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.webContents.send("theme-changed", t);
  }
  return t;
});

// Open a URL in the user's default external browser.
ipcMain.handle("open-external", async (_evt, url) => {
  if (typeof url !== "string" || !url.trim()) return { ok: false, error: "Invalid URL" };
  try {
    await shell.openExternal(url);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
});

function trySpawn(cmd, args, opts = {}) {
  try {
    const child = spawn(cmd, args, {
      detached: true,
      stdio: "ignore",
      windowsHide: false,
      ...opts,
    });
    child.unref();
    return true;
  } catch {
    return false;
  }
}

ipcMain.handle("open-streamdachi", async () => {
  // Priority:
  // 1) STREAMDACHI_URL (open in default browser)
  // 2) STREAMDACHI_PATH (exe/bat)
  // 3) ./streamdachi.path (file containing a path)
  const url = process.env.STREAMDACHI_URL;
  if (url) {
    try { await shell.openExternal(url); return { ok: true, via: "url" }; } catch {}
  }

  let target = process.env.STREAMDACHI_PATH;

  if (!target) {
    const fp = path.join(__dirname, "streamdachi.path");
    try {
      const raw = fs.readFileSync(fp, "utf-8").trim();
      if (raw) target = raw;
    } catch {}
  }

  if (!target) {
    return { ok: false, error: "No StreamDachi target configured." };
  }

  // Windows: .bat needs cmd.exe
  if (process.platform === "win32" && target.toLowerCase().endsWith(".bat")) {
    const ok = trySpawn("cmd.exe", ["/d", "/s", "/c", target], { cwd: path.dirname(target) });
    return ok ? { ok: true, via: "bat" } : { ok: false, error: "Failed to launch .bat" };
  }

  const ok = trySpawn(target, [], { cwd: path.dirname(target) });
  return ok ? { ok: true, via: "path" } : { ok: false, error: "Failed to launch target" };
});

app.on("ready", async () => {
  setUserDataDir();
  createSplash();

  if (DEV) startBackend();

  const ok = await waitForHealth();
  if (!ok) {
    // Keep splash open for debugging instead of a blank app.
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.webContents.openDevTools({ mode: "detach" });
    }
    return;
  }

  const url = DEV
    ? `http://127.0.0.1:${backendPort}`
    : `file://${path.join(__dirname, "client", "dist", "index.html")}`;

  createMain(url);
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

process.on("exit", () => {
  try { __lpKillTree(__lpBackendProc?.pid); } catch (_) {}
});

app.on("before-quit", () => {
  if (__lpQuitting) return;
  __lpQuitting = true;

  // Best-effort graceful shutdown first, then force-kill the tree.
  if (backendProcess && backendProcess.pid) {
    __lpHttpShutdown(backendPort).finally(() => __lpTaskkillTree(backendProcess.pid));
  }
});
