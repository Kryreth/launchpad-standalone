const api = typeof browser !== "undefined" ? browser : chrome;

const ENDPOINTS = [
  "http://127.0.0.1:5100/api/launchpad/browser-tabs/report",
  "http://127.0.0.1:5000/api/launchpad/browser-tabs/report",
  "http://localhost:5100/api/launchpad/browser-tabs/report",
  "http://localhost:5000/api/launchpad/browser-tabs/report"
];

let timer = null;

function scheduleReport(delayMs = 1000) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void sendReport();
  }, delayMs);
}

async function collectUrls() {
  try {
    const tabs = await api.tabs.query({});
    return (tabs || [])
      .map((t) => (t && t.url ? String(t.url) : ""))
      .filter((u) => !!u && !u.startsWith("chrome://") && !u.startsWith("edge://") && !u.startsWith("opera://") && !u.startsWith("about:"));
  } catch {
    return [];
  }
}

async function postToAnyEndpoint(payload) {
  // Send to *all* endpoints so StreamDachi and LaunchPad stay in sync.
  let ok = false;
  for (const url of ENDPOINTS) {
    try {
      await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        // keepalive helps when the worker is getting suspended
        keepalive: true
      });
      ok = true;
    } catch {
      // try next
    }
  }
  return ok;
}

async function sendReport() {
  const urls = await collectUrls();
  const payload = JSON.stringify({ urls });
  await postToAnyEndpoint(payload);
}

try {
  api.tabs.onCreated.addListener(() => scheduleReport(500));
  api.tabs.onRemoved.addListener(() => scheduleReport(500));
  api.tabs.onUpdated.addListener(() => scheduleReport(500));
  if (api.windows && api.windows.onFocusChanged) api.windows.onFocusChanged.addListener(() => scheduleReport(500));
} catch {
  // ignore
}

// periodic refresh to avoid stale status (MV3 service worker safe)
const ALARM_NAME = "streamdachi-tab-scan";

function setupHeartbeat() {
  try {
    if (api?.alarms?.create && api?.alarms?.onAlarm) {
      api.alarms.create(ALARM_NAME, { periodInMinutes: 1 });
      api.alarms.onAlarm.addListener((alarm) => {
        if (alarm?.name === ALARM_NAME) scheduleReport(0);
      });
    } else {
      setInterval(() => scheduleReport(0), 5000);
    }
  } catch {
    setInterval(() => scheduleReport(0), 5000);
  }
}

setupHeartbeat();

// initial
scheduleReport(0);
