import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

type LaunchPadApp = {
  id: string;
  name: string;
  category: string;

  // Optional features
  processNames?: string[];
  downloadUrl?: string;
  homepageUrl?: string;

  // Launch helpers (server uses these)
  launchExeCandidates?: string[];
  launchProtocolUrl?: string;

  // Metadata
  version?: string;
  updated?: string;
};

type LaunchPadManifest = {
  version: number;
  updatedAt?: string;
  apps: LaunchPadApp[];
};

type WebsiteItem = {
  id: string;
  name: string;
  category: string;
  url: string;
};

const LS_SELECTION_DASHBOARD = "launchpad_selection_dashboard_v2";
const LS_SELECTION_DOWNLOAD = "launchpad_selection_download_v2";
const LS_SELECTION_WEBSITES = "launchpad_selection_websites_v1";

const DOWNLOAD_CATEGORIES = [
  "Audio",
  "Automation & Chat",
  "Creation",
  "Editing",
  "Launchers",
  "Streaming",
  "VTuber",
  "Web Browsers",
] as const;

const STREAMDACHI_BASE =
  (import.meta as any)?.env?.VITE_STREAMDACHI_URL ||
  (import.meta as any)?.env?.VITE_STREAMDACHI_BASE_URL ||
  "http://localhost:5000";

const DEFAULT_WEBSITES: WebsiteItem[] = [
  // Social / Platforms (common)
  { id: "twitch", name: "Twitch", category: "Platforms", url: "https://www.twitch.tv/" },
  { id: "youtube", name: "YouTube", category: "Platforms", url: "https://www.youtube.com/" },
  { id: "youtube_studio", name: "YouTube Studio", category: "Platforms", url: "https://studio.youtube.com/" },
  { id: "kick", name: "Kick", category: "Platforms", url: "https://kick.com/" },
  { id: "trovo", name: "Trovo", category: "Platforms", url: "https://trovo.live/" },
  { id: "facebook_gaming", name: "Facebook Gaming", category: "Platforms", url: "https://www.facebook.com/gaming/" },

  { id: "x", name: "X (Twitter)", category: "Social", url: "https://x.com/" },
  { id: "tiktok", name: "TikTok", category: "Social", url: "https://www.tiktok.com/" },
  { id: "instagram", name: "Instagram", category: "Social", url: "https://www.instagram.com/" },
  { id: "bluesky", name: "BlueSky", category: "Social", url: "https://bsky.app/" },
  { id: "reddit", name: "Reddit", category: "Social", url: "https://www.reddit.com/" },

  // Provided in chat
  { id: "eklipse", name: "Eklipse Studio", category: "Streaming Tools", url: "https://studio.eklipse.gg/" },
  { id: "speechify", name: "Speechify Studio", category: "Creative", url: "https://studio.speechify.com/sign-up?src=vo-demo&redirectTo=voice-cloning" },
  { id: "audio_extractor", name: "Audio Extractor", category: "Creative", url: "https://audio-extractor.net/" },
  { id: "canva", name: "Canva", category: "Creative", url: "https://www.canva.com/" },
  { id: "myinstants", name: "MyInstants", category: "Streaming Tools", url: "https://www.myinstants.com/accounts/login/?next=/en/favorites/" },
  { id: "streamelements", name: "StreamElements Dashboard", category: "Streaming Tools", url: "https://streamelements.com/dashboard" },
  { id: "bilibili_workshop", name: "Bilibili Workshop", category: "VTuber & Assets", url: "https://workshop.bilibili.com/homepage" },
  { id: "kudoboard", name: "KudoBoard", category: "Utilities", url: "https://www.kudoboard.com/boards/jsfRhsCT" },
  { id: "reactive_fugi", name: "Reactive by Fugi", category: "Streaming Tools", url: "https://reactive.fugi.tech/" },
  { id: "wheelofnames", name: "Wheel of Names", category: "Utilities", url: "https://wheelofnames.com/" },
  { id: "booth", name: "Booth.pm", category: "VTuber & Assets", url: "https://booth.pm/en" },
  { id: "nightbot", name: "Nightbot Dashboard", category: "Streaming Tools", url: "https://nightbot.tv/login?return_to=%2Fdashboard" },
  { id: "wizebot", name: "WizeBot", category: "Streaming Tools", url: "https://wizebot.tv/en/index" },

  // Monetization
  { id: "patreon", name: "Patreon", category: "Monetization", url: "https://www.patreon.com/" },
  { id: "kofi", name: "Ko-fi", category: "Monetization", url: "https://ko-fi.com/" },
  { id: "throne", name: "Throne", category: "Monetization", url: "https://throne.com/" },
  { id: "fourthwall", name: "Fourthwall", category: "Monetization", url: "https://fourthwall.com/" },
];

function safeParseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function computeUpdatedLabel(m: LaunchPadManifest | null): string {
  const raw = String(m?.updatedAt || "").trim();
  if (!raw) return "";
  return `Updated: ${raw}`;
}

async function postJson(url: string, body: any) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res;
}

export default function ToolsLaunchPad() {
  const { toast } = useToast();

  const [search, setSearch] = useState("");

  // Manifest must be declared BEFORE any hook dependency arrays reference it.
  // (Fixes: "Cannot access 'manifestQuery' before initialization")
  const manifestQuery = useQuery<LaunchPadManifest>({
    queryKey: ["launchpad-manifest"],
    queryFn: async () => {
      const res = await fetch("/api/launchpad/manifest");
      if (!res.ok) throw new Error("manifest_fetch_failed");
      return (await res.json()) as LaunchPadManifest;
    },
  });

  const manifest = manifestQuery.data || null;
  const updatedLabel = computeUpdatedLabel(manifest);
  const manifestAppCount = Array.isArray(manifest?.apps) ? manifest!.apps.length : 0;

  // Fit-to-viewport mode:
  // - When the window is large (fullscreen/maximized), scale down the page so it never scrolls.
  // - When the window is smaller, allow normal scrolling.
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [fitMode, setFitMode] = useState(false);
  const [fitScale, setFitScale] = useState(1);

  const [downloadsOpen, setDownloadsOpen] = useState(true);
  const [websitesOpen, setWebsitesOpen] = useState(true);

  const [selectedDashboard, setSelectedDashboard] = useState<Record<string, boolean>>({});
  const [selectedDownload, setSelectedDownload] = useState<Record<string, boolean>>({});
  const [selectedWebsites, setSelectedWebsites] = useState<Record<string, boolean>>({});

  useLayoutEffect(() => {
    let raf = 0;

    const recompute = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const w = window.innerWidth;
        const h = window.innerHeight;

        // "Fullscreen / maximized" heuristic
        const isLarge = w >= 1280 && h >= 820;
        setFitMode(isLarge);

        if (!isLarge) {
          setFitScale(1);
          return;
        }

        const content = contentRef.current;
        if (!content) {
          setFitScale(1);
          return;
        }

        // Use layout sizes (transform doesn't affect scrollWidth/scrollHeight)
        const contentW = Math.max(1, content.scrollWidth);
        const contentH = Math.max(1, content.scrollHeight);

        // Keep a tiny safety margin so we don't trigger scrollbars
        const availW = Math.max(1, w - 24);
        const availH = Math.max(1, h - 24);

        const s = Math.min(1, availW / contentW, availH / contentH);
        setFitScale(Number.isFinite(s) ? Math.max(0.55, s) : 1);
      });
    };

    recompute();
    window.addEventListener("resize", recompute);
    return () => {
      window.removeEventListener("resize", recompute);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Recompute scaling when content/layout changes (search, accordion toggles, manifest load)
  useLayoutEffect(() => {
    if (!fitMode) return;
    const content = contentRef.current;
    if (!content) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const contentW = Math.max(1, content.scrollWidth);
    const contentH = Math.max(1, content.scrollHeight);
    const availW = Math.max(1, w - 24);
    const availH = Math.max(1, h - 24);
    const s = Math.min(1, availW / contentW, availH / contentH);
    setFitScale(Number.isFinite(s) ? Math.max(0.55, s) : 1);
  }, [fitMode, downloadsOpen, websitesOpen, search, manifestAppCount]);

  useEffect(() => {
    setSelectedDashboard(safeParseJson<Record<string, boolean>>(localStorage.getItem(LS_SELECTION_DASHBOARD)) || {});
    setSelectedDownload(safeParseJson<Record<string, boolean>>(localStorage.getItem(LS_SELECTION_DOWNLOAD)) || {});
    setSelectedWebsites(safeParseJson<Record<string, boolean>>(localStorage.getItem(LS_SELECTION_WEBSITES)) || {});
  }, []);

  useEffect(() => {
    localStorage.setItem(LS_SELECTION_DASHBOARD, JSON.stringify(selectedDashboard));
  }, [selectedDashboard]);

  useEffect(() => {
    localStorage.setItem(LS_SELECTION_DOWNLOAD, JSON.stringify(selectedDownload));
  }, [selectedDownload]);

  useEffect(() => {
    localStorage.setItem(LS_SELECTION_WEBSITES, JSON.stringify(selectedWebsites));
  }, [selectedWebsites]);

  const downloads = useMemo(() => {
    const apps = Array.isArray(manifest?.apps) ? manifest!.apps : [];
    const q = search.trim().toLowerCase();

    const filtered = q
      ? apps.filter((a) => {
          const hay = `${a.name} ${a.category}`.toLowerCase();
          return hay.includes(q);
        })
      : apps;

    // Only show known categories in downloads (everything else still allowed, but we keep layout consistent)
    return filtered.filter((a) => a && typeof a === "object" && a.category && a.category !== "Websites");
  }, [manifest, search]);

  const websites = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = DEFAULT_WEBSITES;

    return q
      ? base.filter((w) => `${w.name} ${w.category}`.toLowerCase().includes(q))
      : base;
  }, [search]);

  const downloadsByCategory = useMemo(() => {
    const map: Record<string, LaunchPadApp[]> = {};
    for (const c of DOWNLOAD_CATEGORIES) map[c] = [];

    for (const a of downloads) {
      const cat = DOWNLOAD_CATEGORIES.includes(a.category as any) ? a.category : "Streaming";
      if (!map[cat]) map[cat] = [];
      map[cat].push(a);
    }

    // keep stable order by name
    for (const c of Object.keys(map)) {
      map[c].sort((x, y) => x.name.localeCompare(y.name));
    }
    return map;
  }, [downloads]);

  const websitesByCategory = useMemo(() => {
    const map: Record<string, WebsiteItem[]> = {};
    for (const w of websites) {
      if (!map[w.category]) map[w.category] = [];
      map[w.category].push(w);
    }
    for (const c of Object.keys(map)) {
      map[c].sort((x, y) => x.name.localeCompare(y.name));
    }
    return map;
  }, [websites]);

  const visibleDownloadIds = useMemo(() => new Set(downloads.map((a) => a.id)), [downloads]);
  const visibleWebsiteIds = useMemo(() => new Set(websites.map((w) => w.id)), [websites]);

  function clearAll() {
    setSelectedDashboard({});
    setSelectedDownload({});
    setSelectedWebsites({});
    toast({ title: "Cleared", description: "All selections cleared." });
  }

  function selectVisible() {
    const nextDash = { ...selectedDashboard };
    const nextDown = { ...selectedDownload };
    const nextWeb = { ...selectedWebsites };

    for (const id of visibleDownloadIds) nextDash[id] = true;
    for (const id of visibleWebsiteIds) nextWeb[id] = true;

    // downloads selection (blue) remains untouched intentionally unless already visible
    // (keeps it as a deliberate action)
    setSelectedDashboard(nextDash);
    setSelectedDownload(nextDown);
    setSelectedWebsites(nextWeb);

    toast({ title: "Selected", description: "Selected all visible items." });
  }

  function toggleDashboard(id: string) {
    setSelectedDashboard((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function toggleDownload(id: string) {
    setSelectedDownload((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function toggleWebsite(id: string) {
    setSelectedWebsites((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function openUrl(url: string) {
    try {
      const res = await postJson("/api/launchpad/open-url", { url });
      if (!res.ok) throw new Error("open_failed");
    } catch {
      // last resort: try browser open
      try { window.open(url, "_blank"); } catch {}
    }
  }

  async function pushPinnedWebsitesToStreamDachi(pinned: WebsiteItem[]) {
    try {
      const res = await fetch(`${STREAMDACHI_BASE}/api/launchpad/pinned-websites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ websites: pinned }),
      });
      if (!res.ok) throw new Error("pin_failed");
    } catch {
      // Ignore; StreamDachi may not be running yet
    }
  }

  async function onDashboardLaunch() {
    const appsToLaunch = (manifest?.apps || []).filter((a) => selectedDashboard[a.id] && a.category !== "Websites");
    const pinnedWebsites = DEFAULT_WEBSITES.filter((w) => selectedWebsites[w.id]);

    try {
      if (appsToLaunch.length > 0) {
        const res = await postJson("/api/launchpad/launch", { apps: appsToLaunch });
        if (!res.ok) {
          toast({ title: "Launch failed", description: "Some apps failed to launch.", variant: "destructive" });
        }
      }

      // Websites: DO NOT open them here. We pin them into StreamDachi instead.
      await pushPinnedWebsitesToStreamDachi(pinnedWebsites);

      // Open StreamDachi dashboard so the pinned websites are visible there
      await openUrl(`${STREAMDACHI_BASE}/`);

      toast({
        title: "Dashboard Launch",
        description: "Apps launched. Websites pinned into StreamDachi dashboard.",
      });
    } catch {
      toast({ title: "Dashboard Launch failed", description: "Something went wrong.", variant: "destructive" });
    }
  }

  async function onDownloadSelected() {
    const selectedApps = (manifest?.apps || []).filter((a) => selectedDownload[a.id]);
    const withUrls = selectedApps.filter((a) => !!a.downloadUrl);
    if (withUrls.length === 0) {
      toast({ title: "Nothing to download", description: "No selected items have a download link." });
      return;
    }

    for (const a of withUrls) {
      await openUrl(a.downloadUrl!);
    }

    toast({ title: "Downloading", description: `Opened ${withUrls.length} download link(s).` });
  }

  function renderCheckbox(checked: boolean, color: "red" | "blue", disabled?: boolean, onClick?: () => void) {
    const base =
      "inline-flex h-4 w-4 rounded-[3px] border transition-colors items-center justify-center";
    const border =
      color === "blue"
        ? "border-[#1e66ff]/80"
        : "border-[#b02020]/80";

    const bg =
      checked
        ? color === "blue"
          ? "bg-[#1e66ff]"
          : "bg-[#b02020]"
        : "bg-transparent";

    const disabledCls = disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer hover:opacity-90";

    return (
      <span
        className={`${base} ${border} ${bg} ${disabledCls}`}
        onClick={disabled ? undefined : onClick}
        role="checkbox"
        aria-checked={checked}
        tabIndex={0}
      />
    );
  }

  if (manifestQuery.isLoading) {
    return (
      <div className="w-full h-full flex items-center justify-center p-10">
        <div className="text-sm opacity-70">Loading LaunchPad…</div>
      </div>
    );
  }

  if (manifestQuery.isError) {
    return (
      <div className="w-full h-full flex items-center justify-center p-10">
        <div className="text-sm text-red-300">Failed to load LaunchPad manifest.</div>
      </div>
    );
  }

  return (
    <div
      ref={viewportRef}
      className={`h-screen w-full ${fitMode ? "overflow-hidden" : "overflow-auto"}`}
    >
      <div className={`${fitMode ? "p-3" : "p-6"} w-full h-full`}>
        <div
          ref={contentRef}
          className="max-w-[1200px] mx-auto"
          style={
            fitMode
              ? {
                  transform: `scale(${fitScale})`,
                  transformOrigin: "top left",
                }
              : undefined
          }
        >
          <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-4xl md:text-5xl font-semibold tracking-wide" style={{ fontFamily: "serif" }}>
              launchpad
            </div>
            <div className="text-sm opacity-70 -mt-1">
              Pick the apps you want, quickly see what is running, then grab installers when you need them.
            </div>
            <div className="text-sm opacity-70 mt-2">
              Dashboard Launch opens your StreamDachi dashboard. Download selected grabs installers for the apps you’ve checked.
              {updatedLabel ? ` (${updatedLabel})` : ""}
            </div>
          </div>
          <div className="mt-2">
            <span className="text-xs px-3 py-1 rounded-full border border-white/10 bg-white/5">standalone</span>
          </div>
          </div>

        <div className="mt-4 flex items-center gap-3">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search apps or categories…"
            className="h-9 flex-1"
          />
          <Button variant="secondary" className="h-9" onClick={selectVisible}>
            Select visible
          </Button>
          <Button variant="secondary" className="h-9" onClick={clearAll}>
            Clear
          </Button>
        </div>

        {/* Downloads */}
        <div className="mt-6 border-t border-white/10 pt-4">
          <button
            className="flex items-center gap-2 text-base font-semibold select-none"
            onClick={() => setDownloadsOpen((v) => !v)}
          >
            <span>Downloads</span>
            <span className="text-xs opacity-70">{downloadsOpen ? "▼" : "▶"}</span>
          </button>

          {downloadsOpen && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {DOWNLOAD_CATEGORIES.map((cat) => {
                const items = downloadsByCategory[cat] || [];
                if (items.length === 0) return null;
                return (
                  <div key={cat}>
                    <div className="text-sm font-semibold mb-2">{cat}</div>
                    <div className="space-y-1.5">
                      {items.map((a) => {
                        const dashChecked = !!selectedDashboard[a.id];
                        const downChecked = !!selectedDownload[a.id];
                        const hasDownload = !!a.downloadUrl;
                        return (
                        <div key={a.id} className="flex items-center gap-2 text-sm">
                            {/* dashboard checkbox (red) */}
                            {renderCheckbox(dashChecked, "red", false, () => toggleDashboard(a.id))}
                            {/* download checkbox (blue) */}
                            {renderCheckbox(downChecked, "blue", !hasDownload, () => toggleDownload(a.id))}
                            <span className="truncate">{a.name}</span>
                            <span className="opacity-40">•</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Major break */}
        <div className="mt-6 border-t border-white/10" />

        {/* Websites */}
        <div className="mt-5 pt-4">
          <button
            className="flex items-center gap-2 text-base font-semibold select-none"
            onClick={() => setWebsitesOpen((v) => !v)}
          >
            <span>Websites</span>
            <span className="text-xs opacity-70">{websitesOpen ? "▼" : "▶"}</span>
          </button>

          {websitesOpen && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
              {(() => {
                const cats = Object.keys(websitesByCategory).sort((a, b) => a.localeCompare(b));
                const cols: string[][] = [[], [], [], []];
                cats.forEach((c, i) => cols[i % 4].push(c));

                return cols.map((colCats, idx) => (
                  <div key={colCats.join("|") || String(idx)} className="space-y-6">
                    {colCats.map((cat) => {
                      const items = websitesByCategory[cat] || [];
                      if (items.length === 0) return null;
                      return (
                        <div key={cat}>
                          <div className="text-sm font-semibold mb-2">{cat}</div>
                          <div className="space-y-1.5">
                            {items.map((w) => {
                              const checked = !!selectedWebsites[w.id];
                              return (
                                <div key={w.id} className="flex items-center gap-2 text-sm">
                                  {renderCheckbox(checked, "red", false, () => toggleWebsite(w.id))}
                                  <button
                                    className="truncate underline-offset-2 hover:underline text-left"
                                    onClick={() => openUrl(w.url)}
                                    title={w.url}
                                  >
                                    {w.name}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ));
              })()}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="mt-6 flex items-center justify-end gap-3">
          <div className="flex items-center gap-4 mr-auto text-xs opacity-70">
            <div className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-[3px] border border-[#b02020]/80" />
              <span>dashboard</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-[3px] border border-[#1e66ff]/80" />
              <span>download</span>
            </div>
          </div>

          <Button className="h-9 bg-[#5a1a1a] hover:bg-[#6a1c1c]" onClick={onDashboardLaunch}>
            Dashboard Launch
          </Button>
          <Button className="h-9 bg-[#0f3ea8] hover:bg-[#1043b8]" onClick={onDownloadSelected}>
            Download selected
          </Button>
        </div>
      </div>
    </div>
    </div>
  );
}
