import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getQueryFn } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import { SiTwitch } from "react-icons/si";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CustomTwitchChatPanel } from "@/components/custom-twitch-chat-panel";

interface AuthenticatedUser {
  id: string;
  twitchUserId: string;
  twitchUsername: string;
  twitchDisplayName: string;
  twitchProfileImageUrl: string | null;
  twitchEmail?: string | null;
}

interface TwitchStatus {
  connected: boolean;
  channel: string | null;
}

interface MixItUpChannelPointReward {
  id: string;
  name: string;
  category: string | null;
  groupName: string | null;
}

interface RightDockProps {
  open: boolean;
}

// Only two layouts now: single and double-horizontal (side by side)
type CustomLayoutMode = "single" | "double-vertical" | "triple-vertical" | "quad-vertical";
type CustomSlotId = "slotA" | "slotB" | "slotC" | "slotD";

type CustomModuleType =
  | "none"
  | "vip-users"
  | "raid-summary"
  | "ai-quick-settings"
  | "followers"
  | "bans"
  | "redemptions";

interface CustomLayoutConfig {
  layout: CustomLayoutMode;
  slots: Record<CustomSlotId, CustomModuleType>;
}

const CUSTOM_LAYOUT_STORAGE_KEY = "streamdachi.customPanelLayout.v4";

const CUSTOM_MODULE_OPTIONS: { value: CustomModuleType; label: string }[] = [
  { value: "none", label: "Empty / None" },
  { value: "vip-users", label: "MIP Users" },
  { value: "raid-summary", label: "Raid Summary" },
  { value: "ai-quick-settings", label: "StreamDachi AI Quick Settings" },
  { value: "followers", label: "Followers Activity" },
  { value: "bans", label: "Bans & Timeouts" },
  { value: "redemptions", label: "Channel Point Redeems" },
];

const DEFAULT_CUSTOM_LAYOUT: CustomLayoutConfig = {
  layout: "single",
  slots: {
    slotA: "none",
    slotB: "none",
    slotC: "none",
    slotD: "none",
  },
};

function loadInitialCustomLayout(): CustomLayoutConfig {
  if (typeof window === "undefined") return DEFAULT_CUSTOM_LAYOUT;

  try {
    const raw = window.localStorage.getItem(CUSTOM_LAYOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOM_LAYOUT;

    const parsed = JSON.parse(raw) as Partial<CustomLayoutConfig>;
    return {
      layout: parsed.layout ?? DEFAULT_CUSTOM_LAYOUT.layout,
      slots: {
        slotA: parsed.slots?.slotA ?? DEFAULT_CUSTOM_LAYOUT.slots.slotA,
        slotB: parsed.slots?.slotB ?? DEFAULT_CUSTOM_LAYOUT.slots.slotB,
        slotC: parsed.slots?.slotC ?? DEFAULT_CUSTOM_LAYOUT.slots.slotC,
        slotD: parsed.slots?.slotD ?? DEFAULT_CUSTOM_LAYOUT.slots.slotD,
      },
    };
  } catch {
    return DEFAULT_CUSTOM_LAYOUT;
  }
}

interface CustomSlotCardProps {
  slotId: CustomSlotId;
  moduleType: CustomModuleType;
  onChangeModule: (slotId: CustomSlotId, value: CustomModuleType) => void;
}

function renderModuleBody(moduleType: CustomModuleType) {
  if (moduleType === "none") {
    return (
      <div className="flex h-full items-center justify-center text-[11px] text-muted-foreground">
        No module assigned to this slot.
      </div>
    );
  }

  if (moduleType === "vip-users") {
    return (
      <div className="flex h-full flex-col gap-2 text-[11px] text-muted-foreground">
        <p className="text-xs font-semibold text-foreground">MIP Users</p>
        <p className="leading-snug">
          Compact view of your MIPs with their Twitch profile pictures and status. Mirrors the MIP
          Management module from the Monitor.
        </p>
        <div className="mt-1 space-y-1 text-[10px]">
          <div className="flex justify-between">
            <span className="font-medium text-foreground">ExampleMIP</span>
            <span className="opacity-75">online • chatting</span>
          </div>
          <div className="flex justify-between opacity-75">
            <span className="font-medium text-foreground">AnotherMIP</span>
            <span>offline • last seen 2h ago</span>
          </div>
        </div>
      </div>
    );
  }

  if (moduleType === "raid-summary") {
    return (
      <div className="flex h-full flex-col gap-2 text-[11px] text-muted-foreground">
        <p className="text-xs font-semibold text-foreground">Raid Summary</p>
        <p className="leading-snug">
          Snapshot of your most recent raids, both incoming and outgoing. Same module type as the
          Raid Summary monitor tile.
        </p>
        <div className="mt-1 space-y-1 text-[10px]">
          <div className="flex justify-between">
            <span className="font-medium text-foreground">StreamerA</span>
            <span>+34 viewers • 15m ago</span>
          </div>
          <div className="flex justify-between opacity-75">
            <span className="font-medium text-foreground">StreamerB</span>
            <span>outgoing • 2h ago</span>
          </div>
        </div>
      </div>
    );
  }

  if (moduleType === "ai-quick-settings") {
    return (
      <div className="flex h-full flex-col gap-2 text-[11px] text-muted-foreground">
        <p className="text-xs font-semibold text-foreground">StreamDachi AI Quick Settings</p>
        <p className="leading-snug">
          A compact control panel for StreamDachi AI behaviour – voice, TTS, and how often it
          replies in chat.
        </p>
        <ul className="mt-1 space-y-1 text-[10px]">
          <li className="flex justify-between">
            <span>AI Replies</span>
            <span className="font-medium text-foreground">Balanced</span>
          </li>
          <li className="flex justify-between opacity-75">
            <span>Voice / TTS</span>
            <span>Enabled</span>
          </li>
          <li className="flex justify-between opacity-75">
            <span>Personality</span>
            <span>Custom</span>
          </li>
        </ul>
      </div>
    );
  }

  if (moduleType === "followers") {
    return (
      <div className="flex h-full flex-col gap-2 text-[11px] text-muted-foreground">
        <p className="text-xs font-semibold text-foreground">Followers Activity</p>
        <p className="leading-snug">
          Lightweight feed of new followers and subs, summarised for quick glances while live.
        </p>
        <div className="mt-1 space-y-1 text-[10px]">
          <div className="flex justify-between">
            <span className="font-medium text-foreground">NewFollower</span>
            <span>followed 3m ago</span>
          </div>
          <div className="flex justify-between opacity-75">
            <span className="font-medium text-foreground">SubPerson</span>
            <span>subscribed 20m ago</span>
          </div>
        </div>
      </div>
    );
  }

  if (moduleType === "bans") {
    return (
      <div className="flex h-full flex-col gap-2 text-[11px] text-muted-foreground">
        <p className="text-xs font-semibold text-foreground">Bans &amp; Timeouts</p>
        <p className="leading-snug">
          Quick glance at recent bans, timeouts, and mod actions, matching the moderation log
          module.
        </p>
        <div className="mt-1 space-y-1 text-[10px]">
          <div className="flex justify-between">
            <span className="font-medium text-foreground">SpammerGuy</span>
            <span>banned • 5m ago</span>
          </div>
          <div className="flex justify-between opacity-75">
            <span className="font-medium text-foreground">BackseatGamer</span>
            <span>600s timeout • 18m ago</span>
          </div>
        </div>
      </div>
    );
  }

  if (moduleType === "redemptions") {
    return (
      <div className="flex h-full flex-col gap-2 text-[11px] text-muted-foreground">
        <p className="text-xs font-semibold text-foreground">Channel Point Redeems</p>
        <p className="leading-snug">
          Shows a compressed list of recent channel point redeems – perfect for keeping an eye on
          requests while streaming.
        </p>
        <div className="mt-1 space-y-1 text-[10px]">
          <div className="flex justify-between">
            <span className="font-medium text-foreground">Highlight Message</span>
            <span>Krystar • 2m ago</span>
          </div>
          <div className="flex justify-between opacity-75">
            <span className="font-medium text-foreground">Hydrate</span>
            <span>Viewers x3 • 10m ago</span>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

function CustomSlotCard({ slotId, moduleType, onChangeModule }: CustomSlotCardProps) {
  return (
    <Card className="flex flex-col min-h-0">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 py-2 px-3 border-b">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
            {slotId === "slotA"
              ? "Slot 1"
              : slotId === "slotB"
              ? "Slot 2"
              : slotId === "slotC"
              ? "Slot 3"
              : "Slot 4"}
          </Badge>
          <span className="text-xs font-medium text-muted-foreground truncate max-w-[8rem]">
            {CUSTOM_MODULE_OPTIONS.find((opt) => opt.value === moduleType)?.label ?? "Empty / None"}
          </span>
        </div>
        <Select
          value={moduleType}
          onValueChange={(value) => onChangeModule(slotId, value as CustomModuleType)}
        >
          <SelectTrigger className="h-7 w-[9.5rem] text-[11px]">
            <SelectValue placeholder="Select module" />
          </SelectTrigger>
          <SelectContent>
            {CUSTOM_MODULE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value} className="text-xs">
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent className="flex-1 min-h-0 p-3">{renderModuleBody(moduleType)}</CardContent>
    </Card>
  );
}

function CustomModePanel() {
  const [config, setConfig] = useState<CustomLayoutConfig>(() => loadInitialCustomLayout());

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(CUSTOM_LAYOUT_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore storage errors
    }
  }, [config]);

  const handleLayoutChange = (layout: CustomLayoutMode) => {
    setConfig((prev) => ({
      ...prev,
      layout,
    }));
  };

  const handleModuleChange = (slotId: CustomSlotId, moduleType: CustomModuleType) => {
    setConfig((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [slotId]: moduleType,
      },
    }));
  };

  const activeSlots: CustomSlotId[] =
    config.layout === "single"
      ? ["slotA"]
      : config.layout === "double-vertical"
      ? ["slotA", "slotB"]
      : config.layout === "triple-vertical"
      ? ["slotA", "slotB", "slotC"]
      : ["slotA", "slotB", "slotC", "slotD"];

  const gridClasses = "grid-cols-1 auto-rows-fr";

  return (
    <div className="flex h-full flex-col px-3 py-2 gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium text-foreground">Custom mode</p>
          <p className="text-[11px] text-muted-foreground">
            Pin any monitor-style module into one or two slots for quick access.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground">Layout</span>
          <Select
            value={config.layout}
            onValueChange={(value) => handleLayoutChange(value as CustomLayoutMode)}
          >
            <SelectTrigger className="h-7 w-[11rem] text-[11px]">
              <SelectValue placeholder="Select layout" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="single" className="text-xs">
                Single (1 module)
              </SelectItem>
              <SelectItem value="double-vertical" className="text-xs">
                Double stack (2 modules)
              </SelectItem>
              <SelectItem value="triple-vertical" className="text-xs">
                Triple stack (3 modules)
              </SelectItem>
              <SelectItem value="quad-vertical" className="text-xs">
                Quad stack (4 modules)
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className={cn("flex-1 min-h-0 grid gap-2", gridClasses)}>
        {activeSlots.map((slotId) => (
          <CustomSlotCard
            key={slotId}
            slotId={slotId}
            moduleType={config.slots[slotId]}
            onChangeModule={handleModuleChange}
          />
        ))}
      </div>
    </div>
  );
}

export default function RightDock({ open }: RightDockProps) {
  const { data: status } = useQuery<TwitchStatus>({
    queryKey: ["/api/twitch/status"],
    refetchInterval: 5000,
  });

  const { data: authenticatedUser } = useQuery<AuthenticatedUser | null>({
    queryKey: ["/api/auth/user"],
    queryFn: getQueryFn<AuthenticatedUser | null>({ on401: "returnNull" }),
    retry: false,
  });


  const [channelPointsOpen, setChannelPointsOpen] = useState(false);
  const [bitsOpen, setBitsOpen] = useState(false);
  const [soundAlertsOpen, setSoundAlertsOpen] = useState(false);

  const [soundAlertsTab, setSoundAlertsTab] = useState<"favorites" | "recent" | "search" | "popout">("favorites");

  const [soundAlertsBrowserSourceUrlDraft, setSoundAlertsBrowserSourceUrlDraft] = useState<string>(() => {

    if (typeof window === "undefined") return "";

    return window.localStorage.getItem("soundalerts_browser_source_url") ?? "";

  });

  const [soundAlertsBrowserSourceUrl, setSoundAlertsBrowserSourceUrl] = useState<string>(() => {

    if (typeof window === "undefined") return "";

    return window.localStorage.getItem("soundalerts_browser_source_url") ?? "";

  });

  const [soundAlertsSearchText, setSoundAlertsSearchText] = useState<string>("");
  const [isSendingChatCommand, setIsSendingChatCommand] = useState(false);
  const [isFiringChannelPoint, setIsFiringChannelPoint] = useState(false);
  const [channelPointsDebugMessage, setChannelPointsDebugMessage] = useState<string | null>(null);
  const [channelPointRewards, setChannelPointRewards] = useState<MixItUpChannelPointReward[]>([]);
  const [isLoadingChannelPoints, setIsLoadingChannelPoints] = useState(false);
  const [channelPointsError, setChannelPointsError] = useState<string | null>(null);
  const [customBitsAmount, setCustomBitsAmount] = useState("");
  const [customGiftCount, setCustomGiftCount] = useState("");


const channelName = useMemo(() => {
    if (status?.channel) return status.channel;
    if (authenticatedUser?.twitchUsername) return authenticatedUser.twitchUsername;
    if (authenticatedUser?.twitchDisplayName) return authenticatedUser.twitchDisplayName;
    return null;
  }, [
    status?.channel,
    authenticatedUser?.twitchUsername,
    authenticatedUser?.twitchDisplayName,
  ]);


  const popoutUrl = useMemo(() => {
    if (!channelName) return null;
    // Fast popout chat; keeps Twitch roles/colors and allows normal chat interaction.
    return `https://www.twitch.tv/popout/${encodeURIComponent(channelName)}/chat?popout=&darkpopout=1`;
  }, [channelName]);
const channelPointsUrl = useMemo(() => {
  if (!channelName) return "https://dashboard.twitch.tv/";
  return `https://dashboard.twitch.tv/u/${encodeURIComponent(
    channelName
  )}/viewer-rewards/channel-points`;
}, [channelName]);

useEffect(() => {
  if (!channelPointsOpen) {
    return;
  }

  let cancelled = false;

  const loadRewards = async () => {
    try {
      setIsLoadingChannelPoints(true);
      setChannelPointsError(null);

      const response = await fetch("/api/channel-points/rewards", {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });

      const json = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            rewards?: MixItUpChannelPointReward[];
            error?: string;
            errorMessage?: string;
          }
        | null;

      if (!response.ok || !json || json.ok === false) {
        const baseMessage =
          (json && (json.errorMessage || json.error)) ||
          `Failed to load Mix It Up rewards (HTTP ${response.status}).`;
        if (!cancelled) {
          setChannelPointsError(baseMessage);
          setChannelPointRewards([]);
        }
        return;
      }

      if (!Array.isArray(json.rewards)) {
        if (!cancelled) {
          setChannelPointsError("Mix It Up did not return a valid rewards list.");
          setChannelPointRewards([]);
        }
        return;
      }

      if (!cancelled) {
        setChannelPointRewards(json.rewards);
      }
    } catch (error) {
      console.error("Failed to load Mix It Up rewards:", error);
      if (!cancelled) {
        setChannelPointsError(
          "Failed to reach Mix It Up on this PC. Make sure it is running with the Developer API enabled."
        );
        setChannelPointRewards([]);
      }
    } finally {
      if (!cancelled) {
        setIsLoadingChannelPoints(false);
      }
    }
  };

  void loadRewards();

  return () => {
    cancelled = true;
  };
}, [channelPointsOpen]);

const twitchBitsPurchaseUrl = "https://www.twitch.tv/bits";

const twitchGiftSubsUrl = useMemo(() => {
  if (!channelName) return "https://www.twitch.tv/subs";
  return `https://www.twitch.tv/subs/${encodeURIComponent(channelName)}`;
}, [channelName]);


  const streamManagerUrl = useMemo(() => {
    if (!channelName) return null;
    // Stream Manager provides creator-side controls including Channel Points + Bits interfaces.
    return `https://dashboard.twitch.tv/u/${encodeURIComponent(channelName)}/stream-manager`;
  }, [channelName]);




  const chatEmbedUrl = useMemo(() => {
    if (!channelName) return null;
    // Official Twitch embedded chat. Requires `parent` to match the app host.
    const host = (typeof window !== "undefined" && window.location && window.location.hostname) ? window.location.hostname : "localhost";
    const parents = new Set<string>();
    if (host) parents.add(host);
    parents.add("localhost");
    parents.add("127.0.0.1");
    const parentParams = Array.from(parents)
      .filter(Boolean)
      .map((p) => `parent=${encodeURIComponent(p)}`)
      .join("&");
    return `https://www.twitch.tv/embed/${encodeURIComponent(channelName)}/chat?${parentParams}&darkpopout=1`;
  }, [channelName]);



  const openExternal = (url: string | null) => {
    if (!url) return;
    try {
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      // ignore
    }
  }




const openPopupWindow = (url: string, name: string) => {




  try {




    window.open(url, name, "width=1200,height=800,noopener,noreferrer");




  } catch {




    // ignore




  }




};





const saveSoundAlertsBrowserSourceUrl = () => {




  const trimmed = (soundAlertsBrowserSourceUrlDraft ?? "").trim();




  setSoundAlertsBrowserSourceUrl(trimmed);




  try {




    window.localStorage.setItem("soundalerts_browser_source_url", trimmed);




  } catch {




    // ignore




  }




};





const clearSoundAlertsBrowserSourceUrl = () => {




  setSoundAlertsBrowserSourceUrlDraft("");




  setSoundAlertsBrowserSourceUrl("");




  try {




    window.localStorage.removeItem("soundalerts_browser_source_url");




  } catch {




    // ignore




  }




};
;

  const sendTwitchChatCommand = async (rawMessage: string) => {
    const message = rawMessage.trim();
    if (!message) return;
    try {
      setIsSendingChatCommand(true);

      const lower = message.toLowerCase();

      if (lower.startsWith("cheer")) {
        openExternal(twitchBitsPurchaseUrl);
      } else if (lower.startsWith("/gift")) {
        openExternal(twitchGiftSubsUrl);
      } else if (popoutUrl) {
        openExternal(popoutUrl);
      }

      await fetch("/api/twitch/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
    } catch (error) {
      console.error("Failed to send Twitch chat command:", error);
    } finally {
      setIsSendingChatCommand(false);
    }
  };


const triggerDebugChannelPoint = async (rewardId: string, rewardName: string) => {
    try {
      setIsFiringChannelPoint(true);
      setChannelPointsDebugMessage(null);

      const response = await fetch("/api/channel-points/trigger-debug", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rewardId, rewardName }),
      });

      let message = `Triggered Mix It Up command for "${rewardName}".`;
      if (response.ok) {
        try {
          const data = await response.json();
          if (data && typeof data.message === "string") {
            message = data.message;
          }
        } catch {
          // ignore JSON parse errors, keep default message
        }
      } else {
        message = `Failed to trigger "${rewardName}" (HTTP ${response.status}). Check server logs.`;
      }

      setChannelPointsDebugMessage(message);
    } catch (error) {
      console.error("Failed to trigger debug channel point:", error);
      setChannelPointsDebugMessage(
        `Failed to trigger "${rewardName}". See server logs for details.`
      );
    } finally {
      setIsFiringChannelPoint(false);
    }
  };


  if (!open) {
    return null;
  }

  return (
    <>
<Dialog open={channelPointsOpen} onOpenChange={setChannelPointsOpen}>
  <DialogContent className="max-w-2xl w-[600px] h-[650px] p-0 overflow-hidden">
    <DialogHeader className="px-4 py-3 border-b">
      <DialogTitle>Channel Points (Debug)</DialogTitle>
    </DialogHeader>
    <div className="h-full bg-[#18181b] text-xs text-gray-100 flex flex-col">
      <div className="p-3 space-y-3">
        <p className="text-[11px]">
          This panel shows Twitch Channel Point commands detected on this PC via the Mix It Up Developer API.
          Clicking one below will trigger it immediately, just like a Channel Point redeem.
        </p>

        <div className="max-h-[480px] overflow-y-auto pr-1">
        <div className="grid grid-cols-4 gap-3 auto-rows-[112px]">
          {isLoadingChannelPoints && (
            <div className="text-[11px] text-[#a1a1aa]">
              Loading Mix It Up commands from this PC...
            </div>
          )}

          {channelPointsError && !isLoadingChannelPoints && (
            <div className="text-[11px] text-red-400 whitespace-pre-line">
              {channelPointsError}
            </div>
          )}

          {!isLoadingChannelPoints &&
            !channelPointsError &&
            channelPointRewards.length === 0 && (
              <div className="text-[11px] text-[#a1a1aa]">
                No Mix It Up commands were found. Make sure Mix It Up is running
                on this PC with the Developer API enabled and has at least one
                Channel Point command configured.
              </div>
            )}

          {!isLoadingChannelPoints &&
            !channelPointsError &&
            channelPointRewards.map((reward) => (
              <button
                key={reward.id}
                type="button"
                onClick={() => triggerDebugChannelPoint(reward.id, reward.name)}
                disabled={isFiringChannelPoint}
                className={cn(
                  "w-[112px] h-[112px] rounded-xl bg-[#9146FF] text-white px-2 py-2 text-left shadow-md",
                  "hover:bg-[#a970ff] transition flex flex-col justify-center"
                )}
              >
                <div className="flex items-center justify-center h-full text-center px-1">
                  <span className="font-semibold text-[11px] leading-tight text-center break-words">
                    {reward.name}
                  </span>
                </div>
              </button>
            ))}
        </div>
        </div>

        {channelPointsDebugMessage && (
          <div className="mt-2 text-[10px] text-[#a1a1aa] border-t border-[#27272f] pt-2">
            {channelPointsDebugMessage}
          </div>
        )}
      </div>
    </div>
  </DialogContent>
</Dialog>


<Dialog open={bitsOpen} onOpenChange={setBitsOpen}>
  <DialogContent className="max-w-2xl w-[600px] h-[650px] p-0 overflow-hidden">
    <DialogHeader className="px-4 py-3 border-b">
      <DialogTitle>Bits & Gift Subs</DialogTitle>
    </DialogHeader>
    <div className="h-full bg-[#18181b] text-xs text-gray-100 flex flex-col">
      <div className="p-3 border-b border-[#27272f] space-y-2">
        <p className="text-[11px] font-semibold">Quick Cheers</p>
        <div className="flex flex-wrap gap-2">
          {[100, 500, 1000, 2000].map((amount) => (
            <button
              key={amount}
              type="button"
              onClick={() => sendTwitchChatCommand(`cheer${amount}`)}
              className="px-3 py-1.5 rounded-md border border-[#3f3f46] bg-[#18181b] hover:bg-[#27272f] transition text-[11px]"
              disabled={isSendingChatCommand}
            >
              Cheer {amount}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-[11px]">Custom:</span>
          <input
            type="number"
            min={1}
            className="h-7 w-20 rounded-md border border-[#3f3f46] bg-[#09090b] px-2 text-[11px]"
            value={customBitsAmount}
            onChange={(e) => setCustomBitsAmount(e.target.value)}
          />
          <button
            type="button"
            className="px-3 py-1.5 rounded-md border border-[#3f3f46] bg-[#18181b] hover:bg-[#27272f] transition text-[11px]"
            onClick={() => {
              if (!customBitsAmount) return;
              sendTwitchChatCommand(`cheer${customBitsAmount}`);
            }}
            disabled={isSendingChatCommand}
          >
            Cheer
          </button>
          <button
            type="button"
            className="px-3 py-1.5 rounded-md border border-[#3f3f46] bg-[#18181b] hover:bg-[#27272f] transition text-[11px]"
            onClick={() => openExternal(twitchBitsPurchaseUrl)}
          >
            Add Bits
          </button>
        </div>
      </div>

      <div className="p-3 border-b border-[#27272f] space-y-2">
        <p className="text-[11px] font-semibold">Gift Subscriptions</p>
        <div className="flex flex-wrap gap-2">
          {[1, 5, 10, 20].map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => sendTwitchChatCommand(`/gift ${count}`)}
              className="px-3 py-1.5 rounded-md border border-[#3f3f46] bg-[#18181b] hover:bg-[#27272f] transition text-[11px]"
              disabled={isSendingChatCommand}
            >
              Gift {count}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-[11px]">Custom:</span>
          <input
            type="number"
            min={1}
            className="h-7 w-20 rounded-md border border-[#3f3f46] bg-[#09090b] px-2 text-[11px]"
            value={customGiftCount}
            onChange={(e) => setCustomGiftCount(e.target.value)}
          />
          <button
            type="button"
            className="px-3 py-1.5 rounded-md border border-[#3f3f46] bg-[#18181b] hover:bg-[#27272f] transition text-[11px]"
            onClick={() => {
              if (!customGiftCount) return;
              sendTwitchChatCommand(`/gift ${customGiftCount}`);
            }}
            disabled={isSendingChatCommand}
          >
            Gift
          </button>
        </div>
      </div>

      <div className="p-3 text-[10px] text-[#a1a1aa] border-t border-[#18181b]">
        Buttons above send standard Twitch chat commands (<code>cheer</code>, <code>/gift</code>). Twitch handles the actual purchase flow in your logged-in session.
      </div>
    </div>
  </DialogContent>
</Dialog>

      <Dialog open={soundAlertsOpen} onOpenChange={setSoundAlertsOpen}>

  <DialogContent className="max-w-2xl w-[600px] h-[650px] p-0 overflow-hidden">

    <DialogHeader className="px-4 py-3 border-b">

      <DialogTitle>Sound Alerts</DialogTitle>

    </DialogHeader>



    <div className="h-full bg-[#18181b] text-xs text-gray-100 flex flex-col">

      <div className="flex-none p-3 border-b border-[#27272f] space-y-2">

        <p className="text-[11px] text-[#e4e4e7]">

          Sound Alerts does not reliably allow the full dashboard to be embedded inside an iframe.

          To keep this panel useful in StreamDachi, we embed your <span className="font-semibold">Sound Alerts Browser Source</span> URL (works in OBS),

          and provide a <span className="font-semibold">Popout</span> option for full dashboard settings.

        </p>



        <div className="flex items-center gap-2">

          <span className="text-[11px] text-[#a1a1aa] whitespace-nowrap">Browser Source URL:</span>

          <input

            type="text"

            placeholder="Paste your Sound Alerts Browser Source URL here..."

            className="h-8 flex-1 rounded-md border border-[#3f3f46] bg-[#09090b] px-2 text-[11px]"

            value={soundAlertsBrowserSourceUrlDraft}

            onChange={(e) => setSoundAlertsBrowserSourceUrlDraft(e.target.value)}

          />

          <button

            type="button"

            className="px-3 py-1.5 rounded-md border border-[#3f3f46] bg-[#18181b] hover:bg-[#27272f] transition text-[11px]"

            onClick={saveSoundAlertsBrowserSourceUrl}

          >

            Save

          </button>

          <button

            type="button"

            className="px-3 py-1.5 rounded-md border border-[#3f3f46] bg-[#18181b] hover:bg-[#27272f] transition text-[11px]"

            onClick={clearSoundAlertsBrowserSourceUrl}

          >

            Clear

          </button>

        </div>



        <div className="flex items-center justify-between gap-2">

          <Tabs value={soundAlertsTab} onValueChange={(v) => setSoundAlertsTab(v)} className="w-full">

            <TabsList className="w-full grid grid-cols-4">

              <TabsTrigger value="favorites" className="text-[11px]">Favorites</TabsTrigger>

              <TabsTrigger value="recent" className="text-[11px]">Recent</TabsTrigger>

              <TabsTrigger value="search" className="text-[11px]">Search</TabsTrigger>

              <TabsTrigger value="popout" className="text-[11px]">Popout</TabsTrigger>

            </TabsList>

          </Tabs>



          <button

            type="button"

            className="px-3 py-1.5 rounded-md border border-[#3f3f46] bg-[#18181b] hover:bg-[#27272f] transition text-[11px] whitespace-nowrap"

            onClick={() => openExternal("https://dashboard.soundalerts.com/")}

          >

            Open Dashboard

          </button>

        </div>

      </div>



      <div className="flex-1 min-h-0 p-3 space-y-2">

        <Tabs value={soundAlertsTab} onValueChange={(v) => setSoundAlertsTab(v)} className="h-full flex flex-col min-h-0">

          <TabsContent value="favorites" className="m-0 flex-1 min-h-0 flex flex-col">

            <div className="text-[11px] text-[#a1a1aa] mb-2">

              Favorites are managed inside the Sound Alerts dashboard. Use Popout to manage them, and paste your Browser Source URL above to preview alerts here.

            </div>

            <div className="flex-1 min-h-0 rounded-md border border-[#27272f] overflow-hidden bg-[#09090b]">

              {soundAlertsBrowserSourceUrl ? (

                <iframe title="Sound Alerts Browser Source" src={soundAlertsBrowserSourceUrl} className="h-full w-full" />

              ) : (

                <div className="p-3 text-[11px] text-[#a1a1aa]">

                  No Browser Source URL set. Open the Sound Alerts dashboard, copy your Browser Source URL, paste it above, and hit Save.

                </div>

              )}

            </div>

          </TabsContent>



          <TabsContent value="recent" className="m-0 flex-1 min-h-0 flex flex-col">

            <div className="text-[11px] text-[#a1a1aa] mb-2">

              Recent alerts will show in your Browser Source preview (depending on your Sound Alerts settings). Use Popout for full history and configuration.

            </div>

            <div className="flex-1 min-h-0 rounded-md border border-[#27272f] overflow-hidden bg-[#09090b]">

              {soundAlertsBrowserSourceUrl ? (

                <iframe title="Sound Alerts Browser Source" src={soundAlertsBrowserSourceUrl} className="h-full w-full" />

              ) : (

                <div className="p-3 text-[11px] text-[#a1a1aa]">

                  No Browser Source URL set. Paste it above to preview alerts inside StreamDachi.

                </div>

              )}

            </div>

          </TabsContent>



          <TabsContent value="search" className="m-0 flex-1 min-h-0 flex flex-col">

            <div className="text-[11px] text-[#a1a1aa] mb-2">

              Sound search and library browsing happen inside the Sound Alerts dashboard. Use the box below to keep a quick reminder of what you’re searching for, then Popout to the dashboard to find it.

            </div>



            <div className="flex items-center gap-2 mb-3">

              <input

                type="text"

                placeholder="Search term (opens dashboard for manual search)..."

                className="h-8 flex-1 rounded-md border border-[#3f3f46] bg-[#09090b] px-2 text-[11px]"

                value={soundAlertsSearchText}

                onChange={(e) => setSoundAlertsSearchText(e.target.value)}

              />

              <button

                type="button"

                className="px-3 py-1.5 rounded-md border border-[#3f3f46] bg-[#18181b] hover:bg-[#27272f] transition text-[11px]"

                onClick={() => openPopupWindow("https://dashboard.soundalerts.com/", "soundalerts_dashboard")}

              >

                Popout Search

              </button>

            </div>



            <div className="flex-1 min-h-0 rounded-md border border-[#27272f] overflow-hidden bg-[#09090b]">

              {soundAlertsBrowserSourceUrl ? (

                <iframe title="Sound Alerts Browser Source" src={soundAlertsBrowserSourceUrl} className="h-full w-full" />

              ) : (

                <div className="p-3 text-[11px] text-[#a1a1aa]">

                  Optional: paste your Browser Source URL above to preview alerts here while you search/configure in the dashboard.

                </div>

              )}

            </div>

          </TabsContent>



          <TabsContent value="popout" className="m-0 flex-1 min-h-0 flex flex-col">

            <div className="text-[11px] text-[#a1a1aa] mb-3">

              Use this if you want the full Sound Alerts UI and settings inside a separate window (no StreamDachi restart).

            </div>



            <div className="flex flex-wrap gap-2 mb-3">

              <button

                type="button"

                className="px-3 py-1.5 rounded-md border border-[#3f3f46] bg-[#18181b] hover:bg-[#27272f] transition text-[11px]"

                onClick={() => openPopupWindow("https://dashboard.soundalerts.com/", "soundalerts_dashboard")}

              >

                Popout Dashboard

              </button>



              <button

                type="button"

                className="px-3 py-1.5 rounded-md border border-[#3f3f46] bg-[#18181b] hover:bg-[#27272f] transition text-[11px]"

                onClick={() => openExternal("https://dashboard.soundalerts.com/")}

              >

                Open in Browser

              </button>

            </div>



            <div className="flex-1 min-h-0 rounded-md border border-[#27272f] overflow-hidden bg-[#09090b]">

              {soundAlertsBrowserSourceUrl ? (

                <iframe title="Sound Alerts Browser Source" src={soundAlertsBrowserSourceUrl} className="h-full w-full" />

              ) : (

                <div className="p-3 text-[11px] text-[#a1a1aa]">

                  If you want a live preview inside StreamDachi, paste your Sound Alerts Browser Source URL above and Save.

                </div>

              )}

            </div>

          </TabsContent>

        </Tabs>

      </div>

    </div>

  </DialogContent>

</Dialog>

      <aside className="hidden xl:flex flex-col w-[360px] border-l bg-background/95">
        <Tabs defaultValue="twitch" className="flex flex-col flex-1 min-h-0">
          <div className="flex items-center justify-between px-3 pt-3 pb-2 border-b">
            <div>
              <p className="text-[11px] font-semibold tracking-wide uppercase text-muted-foreground">
                Chat Panel
              </p>
              <p className="text-[11px] text-muted-foreground">
                Switch between official Twitch chat and your custom module layout.
              </p>
            </div>
          </div>

          <TabsList className="mx-3 mt-2 grid grid-cols-2">
            <TabsTrigger value="twitch" className="text-[11px] flex items-center gap-1">
              <SiTwitch className="h-3 w-3 text-[#9146FF]" />
              Twitch Chat
            </TabsTrigger>
            <TabsTrigger value="custom" className="text-[11px]">
              Custom Mode
            </TabsTrigger>
          </TabsList>

          <div className="flex-1 min-h-0">
            <TabsContent value="twitch" className="h-full">
              <div className="flex h-full flex-col gap-2 px-3 py-2">
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <SiTwitch className="h-3 w-3 text-[#9146FF]" />
                    {status?.connected ? (
                      <span>
                        Connected to{" "}
                        <span className="font-semibold">
                          {channelName ?? authenticatedUser?.twitchDisplayName ?? "your channel"}
                        </span>
                      </span>
                    ) : (
                      <span>Not connected to Twitch chat</span>
                    )}
                  </div>
                </div>

                <div className="rounded-md border p-2 space-y-2">
  <div className="text-[11px] text-muted-foreground text-center">
    Use <span className="font-semibold">Rewards</span>, <span className="font-semibold">Bits</span>, and <span className="font-semibold">Sound Alerts</span> for Channel Points and Bits. Chat is rendered here in StreamDachi.
  </div>
  <div className="flex items-center justify-center gap-2">
    <button
      type="button"
      onClick={() => setChannelPointsOpen(true)}
      className="px-3 py-1.5 rounded-md border text-[11px] font-medium hover:bg-accent hover:text-accent-foreground transition"
      title="Open Channel Points"
    >
      Channel Points
    </button>
    <button
      type="button"
      onClick={() => setBitsOpen(true)}
      className="px-3 py-1.5 rounded-md border text-[11px] font-medium hover:bg-accent hover:text-accent-foreground transition"
      title="Open Bits"
    >
      Bits
    </button>
    <button
      type="button"
      onClick={() => setSoundAlertsOpen(true)}
      className="px-3 py-1.5 rounded-md border text-[11px] font-medium hover:bg-accent hover:text-accent-foreground transition"
      title="Open Sound Alerts"
    >
      Sound Alerts
    </button>
    <button
      type="button"
      onClick={() => openExternal(popoutUrl)}
      disabled={!popoutUrl}
      className="px-3 py-1.5 rounded-md border text-[11px] font-medium hover:bg-accent hover:text-accent-foreground transition disabled:opacity-50 disabled:pointer-events-none"
      title="Open Twitch Popout Chat"
    >
      Popout
    </button>
  </div>
</div>

                <div className="flex-1 min-h-0 rounded-md border overflow-hidden">
                  {!channelName ? (
                    <div className="p-3 text-[11px] text-muted-foreground">
                      Twitch chat will appear here once you&apos;ve connected your Twitch account and configured your channel in{" "}
                      <span className="font-semibold">Settings &gt; Twitch Configuration</span>.
                    </div>
                  ) : (
                    <CustomTwitchChatPanel
                      channelName={channelName ?? authenticatedUser?.twitchDisplayName ?? "your channel"}
                    />
                  )}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="custom" className="h-full">
              <CustomModePanel />
            </TabsContent>
          </div>
        </Tabs>
      </aside>
    </>
  );
}