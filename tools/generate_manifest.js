/**
 * Generate launchpad/manifest.json and per-app current/manifest.json
 * from launchpad/<app_id>/current/*.txt
 *
 * Output format matches the StreamDachi LaunchPad UI:
 * {
 *   version: 1,
 *   updatedAt: "YYYY-MM-DD",
 *   apps: [{ id, name, category, downloadUrl, processNames?, ... }]
 * }
 */
const fs = require("fs");
const path = require("path");

function readText(p) {
  try { return fs.readFileSync(p, "utf8").trim(); } catch { return ""; }
}

const root = path.join(__dirname, "..", "launchpad");
const nowIso = new Date().toISOString();

const PROCESS_MAP = {
  audacity: ["audacity.exe"],
  nvidia_broadcast: ["nvidia broadcast.exe", "nvbroadcast.exe"],
};

function normalizeDate(d) {
  // Prefer YYYY-MM-DD; if the file is empty or unparseable, return today's date.
  if (!d) return nowIso.slice(0, 10);
  const trimmed = String(d).trim();
  // Already ISO-ish
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  // Try MM/DD/YYYY
  const m = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const mm = String(m[1]).padStart(2, "0");
    const dd = String(m[2]).padStart(2, "0");
    const yyyy = m[3];
    return `${yyyy}-${mm}-${dd}`;
  }
  return nowIso.slice(0, 10);
}

const apps = [];
for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const id = entry.name;
  const cur = path.join(root, id, "current");
  if (!fs.existsSync(cur)) continue;

  const link = readText(path.join(cur, "link.txt"));
  if (!link) continue;

  const name = readText(path.join(cur, "name.txt")) || id;
  const category = readText(path.join(cur, "category.txt"));
  const version = readText(path.join(cur, "version.txt"));
  const notes = readText(path.join(cur, "notes.txt"));
  const source = readText(path.join(cur, "source.txt"));
  const updated = readText(path.join(cur, "updated.txt"));

  const app = { id, name, category: category || "Other", downloadUrl: link };
  const processNames = PROCESS_MAP[id];
  if (processNames) app.processNames = processNames;
  if (version) app.version = version;
  if (notes) app.notes = notes;
  if (source) app.source = source;
  if (updated) app.updated = normalizeDate(updated);

  apps.push(app);

  fs.writeFileSync(
    path.join(cur, "manifest.json"),
    JSON.stringify({ version: 1, updatedAt: app.updated || nowIso.slice(0, 10), apps: [app] }, null, 2) + "\n"
  );
}

apps.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
const updatedAt = nowIso.slice(0, 10);
const manifest = { version: 1, updatedAt, apps };

fs.writeFileSync(path.join(root, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Generated manifest for ${apps.length} apps -> launchpad/manifest.json`);
