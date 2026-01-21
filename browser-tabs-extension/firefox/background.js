const api = typeof browser !== "undefined" ? browser : chrome;

// MV3 service workers don't keep setInterval reliably; use alarms as a heartbeat when available.
try {
  if (api.alarms && api.alarms.create) {
    api.alarms.create("streamdachi_lp_report", { periodInMinutes: 1 });
    api.alarms.onAlarm.addListener((alarm) => {
      if (alarm && alarm.name === "streamdachi_lp_report") sendReport();
    });
  }
} catch {
  // ignore
}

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

async function postToAllEndpoints(payload) {
  let okCount = 0;
  for (const baseUrl of endpointBaseUrls) {
    const url = `${baseUrl}?t=${Date.now()}`;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res && res.ok) okCount++;
    } catch {
      // ignore
    }
  }
  return okCount > 0;
}

async function sendReport() {
  const urls = await collectUrls();
  const payload = JSON.stringify({ urls });
  await postToAllEndpoints(payload);
}

try {
  api.tabs.onCreated.addListener(() => scheduleReport(500));
  api.tabs.onRemoved.addListener(() => scheduleReport(500));
  api.tabs.onUpdated.addListener(() => scheduleReport(500));
  if (api.windows && api.windows.onFocusChanged) api.windows.onFocusChanged.addListener(() => scheduleReport(500));
} catch {
  // ignore
}

// periodic refresh to avoid stale status
setInterval(() => scheduleReport(0), 5000);

// initial
scheduleReport(0);