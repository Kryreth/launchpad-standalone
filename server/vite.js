const fs = require("fs");
const path = require("path");
const express = require("express");

// Lightweight logger matching StreamDachi-style output.
function log(message) {
  console.log(`[ui] ${message}`);
}

async function setupVite(app, server) {
  const { createServer: createViteServer } = await import("vite");

  const clientRoot = path.resolve(__dirname, "..", "client");
  const viteConfigFile = path.resolve(clientRoot, "vite.config.ts");

  const vite = await createViteServer({
    root: clientRoot,
    configFile: viteConfigFile,
    server: { middlewareMode: true, hmr: { server } },
    appType: "custom",
  });

  app.use(vite.middlewares);
  log("Vite dev middleware mounted (client/)");

  app.use("*", async (req, res, next) => {
    try {
      const url = req.originalUrl;
      const templatePath = path.resolve(clientRoot, "index.html");
      let template = await fs.promises.readFile(templatePath, "utf-8");
      template = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(template);
    } catch (e) {
      vite.ssrFixStacktrace(e);
      next(e);
    }
  });
}

function serveStatic(app) {
  const distPath = path.resolve(__dirname, "..", "client", "dist");
  const indexHtml = path.resolve(distPath, "index.html");

  app.use(express.static(distPath));
  app.use("*", async (_req, res) => {
    res.sendFile(indexHtml);
  });
}

module.exports = { setupVite, serveStatic };
