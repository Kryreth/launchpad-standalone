const express = require("express");
const path = require("path");
const fs = require("fs");
const http = require("http");

const { registerRoutes } = require("./routes");
const { setupVite, serveStatic } = require("./vite");

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));

// Serve the bundled LaunchPad library folder (manifest + per-app metadata)
const launchpadDir = path.resolve(__dirname, "..", "launchpad");
app.use("/launchpad", express.static(launchpadDir));

// Simple health endpoint used by Electron while waiting for backend
app.get("/health", (_req, res) => res.status(200).send("ok"));


// __LP_BACKEND_SHUTDOWN__ permanent backend shutdown (kills Node on exit/crash)
let __lpServerRef = null;
let __lpShuttingDown = false;

function __lpIsPidAlive(pid) {
  try {
    const p = Number(pid);
    if (!Number.isFinite(p) || p <= 0) return false;
    process.kill(p, 0);
    return true;
  } catch {
    return false;
  }
}

function __lpGracefulShutdown(reason) {
  if (__lpShuttingDown) return;
  __lpShuttingDown = true;

  try {
    if (__lpServerRef) {
      __lpServerRef.close(() => process.exit(0));
    }
  } catch {
    // ignore
  }

  setTimeout(() => process.exit(0), 1200).unref?.();
}

app.post("/__shutdown", (_req, res) => {
  res.status(200).json({ ok: true });
  setTimeout(() => __lpGracefulShutdown("api"), 50);
});

const __lpParentPid = Number(process.env.LAUNCHPAD_PARENT_PID || 0);
if (Number.isFinite(__lpParentPid) && __lpParentPid > 0) {
  setInterval(() => {
    if (!__lpIsPidAlive(__lpParentPid)) {
      __lpGracefulShutdown("parent_dead");
    }
  }, 1500).unref?.();
}

process.on("SIGTERM", () => __lpGracefulShutdown("sigterm"));
process.on("SIGINT", () => __lpGracefulShutdown("sigint"));

function writePortFile(port) {
  try {
    const fp = path.resolve(__dirname, "..", ".launchpad-port");
    fs.writeFileSync(fp, String(port), "utf-8");
  } catch {
    // ignore
  }
}

(async () => {
  const server = await registerRoutes(app);
  __lpServerRef = server;


  // Vite dev middleware for the client
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const basePort = Number(process.env.PORT || 5100);

  // Listen with automatic port bump on EADDRINUSE (StreamDachi-like resilience)
  const maxBumps = 25;
  let attempt = 0;

  const tryListen = (port) => {
    server.once("error", (err) => {
      if ((err && err.code === "EADDRINUSE") || err.code === "EACCES") {
        if (attempt < maxBumps) {
          attempt += 1;
          const nextPort = port + 1;
          console.log(`[ui] port ${port} unavailable (${err.code}); trying ${nextPort}…`);
          setTimeout(() => tryListen(nextPort), 250);
          return;
        }
      }
      console.error("[ui] server listen failed:", err);
      process.exit(1);
    });

    server.listen(port, "0.0.0.0", () => {
      writePortFile(port);
      console.log(`[ui] serving on port ${port}`);
    });
  };

  tryListen(basePort);
})();
