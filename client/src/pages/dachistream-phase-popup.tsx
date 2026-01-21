import { useMemo, useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";

function getPhaseName(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("phase") || params.get("popupPhase") || "StreamDachi Phase";
  } catch {
    return "StreamDachi Phase";
  }
}

interface Settings {
  id: string;
  twitchChannel: string;
  autoModeration: boolean;
  sentimentThreshold: number;
  topicAllowlist: string[];
  topicBlocklist: string[];
  useDatabasePersonalization: boolean;
  streamerVoiceOnlyMode: boolean;
  dachiastreamSelectionStrategy: string;
  dachiastreamAutoSendToChat: boolean;
  audioMicMode: string;
  audioCooldownBetweenReplies: number;
  audioAiVoiceActive: boolean;
  dachiastreamCycleInterval: number;
  dachipoolEnabled: boolean;
  dachipoolMaxChars: number;
  dachipoolEnergy: string;
  dachipoolMode: string;
  dachipoolShoutoutCooldownHours: number;
  autoShoutoutsEnabled: boolean;
  ttsEnabled: boolean;
  ttsVoice: string | null;
  ttsPitch: number;
  ttsRate: number;
  ttsVolume: number;
}

type Phase2MicMode = "muted" | "push-to-talk" | "toggle" | "continuous";

interface DachiStreamStatus {
  status: string;
  bufferCount: number;
  lastCycleTime: string | null;
  nextCycleTime: string | null;
  secondsUntilNextCycle: number;
  selectedMessage: {
    username?: string;
    message?: string;
  } | null;
  aiResponse: string | null;
  error: string | null;
}

interface DachiStreamLog {
  timestamp: string;
  type: "info" | "status" | "message" | "selection" | "ai_response" | "error";
  message: string;
  data?: any;
}

interface ChatMessage {
  id: string;
  username: string;
  message: string;
  eventType?: string;
  timestamp?: string | number;
}

const PHASE2_TWITCH_TIMER_OPTIONS = [
  { label: "5 seconds", value: 5 },
  { label: "10 seconds", value: 10 },
  { label: "15 seconds", value: 15 },
  { label: "20 seconds", value: 20 },
  { label: "25 seconds", value: 25 },
  { label: "30 seconds", value: 30 },
  { label: "45 seconds", value: 45 },
  { label: "1 minute", value: 60 },
  { label: "2 minutes", value: 120 },
] as const;

function formatTimestamp(value?: string | number | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString();
}

export default function DachiStreamPhasePopup() {
  const phaseName = useMemo(() => getPhaseName(), []);
  const phaseNameLower = phaseName.toLowerCase();
  const isPhaseTwo =
    phaseNameLower.includes("phase 2") ||
    phaseNameLower.includes("waiting") ||
    phaseNameLower.includes("collecting response");
  const isPhaseFour =
    phaseNameLower.includes("phase 4") ||
    phaseNameLower.includes("input processed") ||
    phaseNameLower.includes("processed");
  const isPhaseFive =
    phaseNameLower.includes("phase 5") ||
    phaseNameLower.includes("apply text ai") ||
    phaseNameLower.includes("text ai config");

  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<"settings" | "debug" | "watcher" | "errors">("settings");

  // Local toggles (UI-only for now)
  const [phaseEnabled, setPhaseEnabled] = useState(true);
  const [debugEnabled, setDebugEnabled] = useState(true);
  const [watcherEnabled, setWatcherEnabled] = useState(true);
  const [showPhase4TwitchResponse, setShowPhase4TwitchResponse] = useState(true);

  // Phase 2 Twitch timer + mic settings
  const [phase2Timer, setPhase2Timer] = useState<number>(15);
  const [phase2MicMode, setPhase2MicMode] = useState<Phase2MicMode>("muted");
  const [phase2MicDelay, setPhase2MicDelay] = useState<number>(3);

  // Phase 4 (Twitch-only) priority + vibe scan settings
  const [phase4Order, setPhase4Order] = useState<string[]>(["raids", "vip", "subs_bits", "regular"]);
  const [phase4Weights, setPhase4Weights] = useState<Record<string, number>>({
    mods: 100,
    raids: 80,
    vip: 60,
    subs_bits: 40,
    regular: 20,
  });
  const [phase4VibeScanEnabled, setPhase4VibeScanEnabled] = useState<boolean>(true);
  const [phase4GreetingThreshold, setPhase4GreetingThreshold] = useState<number>(60);

  // Phase 5 – Text AI settings
  const [phase5TextAiProvider, setPhase5TextAiProvider] = useState("groq");
  const [phase5TonePreset, setPhase5TonePreset] = useState("Friendly Casual");
  const [phase5ResponsePrefix, setPhase5ResponsePrefix] = useState("");
  const [phase5AllowMarkdown, setPhase5AllowMarkdown] = useState(false);
  const [phase5SplitMode, setPhase5SplitMode] = useState("single");
  const [phase5EmojiEnabled, setPhase5EmojiEnabled] = useState(true);
  const [phase5EmojiFrequency, setPhase5EmojiFrequency] = useState<[number]>([30]);
  const [phase5Humor, setPhase5Humor] = useState<[number]>([50]);
  const [phase5Sass, setPhase5Sass] = useState<[number]>([20]);
  const [phase5Emotion, setPhase5Emotion] = useState<[number]>([50]);
  const [phase5Anger, setPhase5Anger] = useState<[number]>([0]);
  const [phase5Happiness, setPhase5Happiness] = useState<[number]>([50]);
  const [phase5PerUserContextEnabled, setPhase5PerUserContextEnabled] = useState(true);
  const [phase5PerUserContextDepth, setPhase5PerUserContextDepth] = useState<[number]>([5]);

  const [phase5ProfanityHandling, setPhase5ProfanityHandling] = useState("allow");
  const [phase5ProfanityLimitMode, setPhase5ProfanityLimitMode] = useState("unlimited");
  const [phase5ProfanityLimitCount, setPhase5ProfanityLimitCount] = useState<[number]>([2]);
  const [phase5ProfanityReplacementStyle, setPhase5ProfanityReplacementStyle] = useState("silly");

  const [phase5CharacterTemplate, setPhase5CharacterTemplate] = useState("");
  const [phase5CharacterNotes, setPhase5CharacterNotes] = useState("");

  const [phase5Filter1Enabled, setPhase5Filter1Enabled] = useState(false);
  const [phase5Filter1, setPhase5Filter1] = useState("");
  const [phase5Filter2Enabled, setPhase5Filter2Enabled] = useState(false);
  const [phase5Filter2, setPhase5Filter2] = useState("");
  const [phase5Filter3Enabled, setPhase5Filter3Enabled] = useState(false);
  const [phase5Filter3, setPhase5Filter3] = useState("");
  const [phase5Filter4Enabled, setPhase5Filter4Enabled] = useState(false);
  const [phase5Filter4, setPhase5Filter4] = useState("");
  const [phase5Filter5Enabled, setPhase5Filter5Enabled] = useState(false);
  const [phase5Filter5, setPhase5Filter5] = useState("");

  const { data: settings } = useQuery<Settings[]>({
    queryKey: ["/api/settings"],
    queryFn: async () => await apiRequest("GET", "/api/settings"),
  });

  const { data: dachiStatus } = useQuery<DachiStreamStatus | null>({
    queryKey: ["/api/dachistream/status"],
    queryFn: async () => {
      try {
        return await apiRequest("GET", "/api/dachistream/status");
      } catch {
        return null;
      }
    },
  });

  const { data: dachiLogs } = useQuery<DachiStreamLog[]>({
    queryKey: ["/api/dachistream/logs"],
    queryFn: async () => await apiRequest("GET", "/api/dachistream/logs"),
  });

  const { data: bufferMessages } = useQuery<ChatMessage[]>({
    queryKey: ["/api/dachistream/buffer"],
    queryFn: async () => await apiRequest("GET", "/api/dachistream/buffer"),
  });

  useEffect(() => {
    if (!settings || settings.length === 0) return;
    const s = settings[0];

    if (typeof s.dachiastreamCycleInterval === "number") {
      setPhase2Timer(s.dachiastreamCycleInterval);
    }

    if (s.audioMicMode) {
      setPhase2MicMode(s.audioMicMode as Phase2MicMode);
    }

    if (typeof s.audioCooldownBetweenReplies === "number") {
      setPhase2MicDelay(s.audioCooldownBetweenReplies);
    }

    // Phase 4
    if (Array.isArray((s as any).stage1Phase4PriorityOrder)) {
      setPhase4Order((s as any).stage1Phase4PriorityOrder);
    }
    if ((s as any).stage1Phase4PriorityWeights && typeof (s as any).stage1Phase4PriorityWeights === "object") {
      setPhase4Weights((prev) => ({ ...prev, ...(s as any).stage1Phase4PriorityWeights }));
    }
    if (typeof (s as any).stage1Phase4VibeScanEnabled === "boolean") {
      setPhase4VibeScanEnabled((s as any).stage1Phase4VibeScanEnabled);
    }
    if (typeof (s as any).stage1Phase4GreetingThreshold === "number") {
      setPhase4GreetingThreshold((s as any).stage1Phase4GreetingThreshold);
    }

    // Phase 5 – Text AI
    setPhase5TextAiProvider((s as any).phase5TextAiProvider || "groq");
    setPhase5TonePreset((s as any).phase5TonePreset || "Friendly Casual");
    setPhase5ResponsePrefix((s as any).phase5ResponsePrefix || "");
    setPhase5AllowMarkdown(!!(s as any).phase5AllowMarkdown);
    setPhase5SplitMode((s as any).phase5SplitMode || "single");
    setPhase5EmojiEnabled((s as any).phase5EmojiEnabled !== false);
    setPhase5EmojiFrequency([((s as any).phase5EmojiFrequency ?? 30)]);
    setPhase5Humor([((s as any).phase5Humor ?? 50)]);
    setPhase5Sass([((s as any).phase5Sass ?? 20)]);
    setPhase5Emotion([((s as any).phase5Emotion ?? 50)]);
    setPhase5Anger([((s as any).phase5Anger ?? 0)]);
    setPhase5Happiness([((s as any).phase5Happiness ?? 50)]);
    setPhase5PerUserContextEnabled((s as any).phase5PerUserContextEnabled !== false);
    setPhase5PerUserContextDepth([((s as any).phase5PerUserContextDepth ?? 5)]);

    setPhase5ProfanityHandling((s as any).phase5ProfanityHandling || "allow");
    setPhase5ProfanityLimitMode((s as any).phase5ProfanityLimitMode || "unlimited");
    setPhase5ProfanityLimitCount([((s as any).phase5ProfanityLimitCount ?? 2)]);
    setPhase5ProfanityReplacementStyle((s as any).phase5ProfanityReplacementStyle || "silly");

    setPhase5CharacterTemplate((s as any).phase5CharacterTemplate || "");
    setPhase5CharacterNotes((s as any).phase5CharacterNotes || "");

    setPhase5Filter1Enabled(!!(s as any).phase5Filter1Enabled);
    setPhase5Filter1((s as any).phase5Filter1 || "");
    setPhase5Filter2Enabled(!!(s as any).phase5Filter2Enabled);
    setPhase5Filter2((s as any).phase5Filter2 || "");
    setPhase5Filter3Enabled(!!(s as any).phase5Filter3Enabled);
    setPhase5Filter3((s as any).phase5Filter3 || "");
    setPhase5Filter4Enabled(!!(s as any).phase5Filter4Enabled);
    setPhase5Filter4((s as any).phase5Filter4 || "");
    setPhase5Filter5Enabled(!!(s as any).phase5Filter5Enabled);
    setPhase5Filter5((s as any).phase5Filter5 || "");

  }, [settings]);

  const updateSettingsMutation = useMutation({
    mutationFn: async (newPartial: Partial<Settings>) => {
      if (!settings || settings.length === 0) {
        throw new Error("Settings not loaded");
      }
      const id = settings[0].id;
      return await apiRequest("PATCH", `/api/settings/${id}`, newPartial);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: "Settings updated",
        description: "Saved successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to update settings",
        description: error?.message ?? "An error occurred while saving settings.",
        variant: "destructive",
      });
    },
  });

  const handleSavePhase2 = () => {
    if (!isPhaseTwo || !settings || settings.length === 0) return;

    updateSettingsMutation.mutate({
      dachiastreamCycleInterval: phase2Timer,
      audioMicMode: phase2MicMode,
      audioCooldownBetweenReplies: phase2MicDelay,
    });
  };

  const movePhase4Item = (tier: string, dir: -1 | 1) => {
    setPhase4Order((current) => {
      const idx = current.indexOf(tier);
      if (idx === -1) return current;
      const next = [...current];
      const swapWith = idx + dir;
      if (swapWith < 0 || swapWith >= next.length) return current;
      const tmp = next[swapWith];
      next[swapWith] = next[idx];
      next[idx] = tmp;
      return next;
    });
  };

  
const handleSavePhase5 = () => {
    if (!isPhaseFive || !settings || settings.length === 0) return;

    updateSettingsMutation.mutate({
      // Phase 5 – Text AI
      phase5TextAiProvider,
      phase5TonePreset,
      phase5ResponsePrefix,
      phase5AllowMarkdown,
      phase5SplitMode,
      phase5EmojiEnabled,
      phase5EmojiFrequency: phase5EmojiFrequency[0],
      phase5Humor: phase5Humor[0],
      phase5Sass: phase5Sass[0],
      phase5Emotion: phase5Emotion[0],

      phase5Anger: phase5Anger[0],
      phase5Happiness: phase5Happiness[0],
      phase5PerUserContextEnabled,
      phase5PerUserContextDepth: phase5PerUserContextDepth[0],
      phase5ProfanityHandling,
      phase5ProfanityLimitMode,
      phase5ProfanityLimitCount: phase5ProfanityLimitCount[0],
      phase5ProfanityReplacementStyle,

      phase5CharacterTemplate,
      phase5CharacterNotes,

      phase5Filter1Enabled,
      phase5Filter1,
      phase5Filter2Enabled,
      phase5Filter2,
      phase5Filter3Enabled,
      phase5Filter3,
      phase5Filter4Enabled,
      phase5Filter4,
      phase5Filter5Enabled,
      phase5Filter5,
    } as any);
  };

const handleSavePhase4 = () => {
    if (!isPhaseFour || !settings || settings.length === 0) return;

    updateSettingsMutation.mutate({
      dachiastreamSelectionStrategy: "phase4_priority" as any,
      stage1Phase4PriorityOrder: phase4Order,
      stage1Phase4PriorityWeights: phase4Weights,
      stage1Phase4VibeScanEnabled: phase4VibeScanEnabled,
      stage1Phase4GreetingThreshold: phase4GreetingThreshold,
    } as any);
  };

  const handleResetPhase2 = () => {
    if (settings && settings.length > 0) {
      const current = settings[0];

      if (typeof current.dachiastreamCycleInterval === "number") {
        setPhase2Timer(current.dachiastreamCycleInterval);
      } else {
        setPhase2Timer(15);
      }

      if (current.audioMicMode) {
        setPhase2MicMode(current.audioMicMode as Phase2MicMode);
      }

      if (typeof current.audioCooldownBetweenReplies === "number") {
        setPhase2MicDelay(current.audioCooldownBetweenReplies);
      }
    } else {
      // Fallback to safe defaults if settings are not yet loaded.
      setPhase2Timer(15);
      setPhase2MicMode("muted");
      setPhase2MicDelay(5);
    }
  };

  const logs = dachiLogs ?? [];
  const errorLogs = logs.filter((log) => log.type === "error");
  const totalLogs = logs.length;

  const handleClose = () => {
    try {
      window.close();
    } catch {
      // ignore
    }
  };

  const visibleBuffer = (bufferMessages ?? []).slice(0, 20);
const selectedMessageText = useMemo(() => {
  if (!dachiStatus || !dachiStatus.selectedMessage) return undefined;
  const selected = dachiStatus.selectedMessage;
  const username = selected.username || "unknown";
  const message = selected.message || "";
  if (!message) return undefined;
  return `${username}: ${message}`;
}, [dachiStatus]);


  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-3xl border border-emerald-500/40 bg-gradient-to-b from-slate-900/90 to-slate-950 shadow-[0_0_40px_rgba(16,185,129,0.35)]">
        <CardHeader className="border-b border-emerald-500/30 pb-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl font-semibold tracking-tight">
                {phaseName}
              </CardTitle>
              <CardDescription className="text-xs text-emerald-300/80 mt-1">
                Neon phase control panel – timers, mic path, watcher, and debugging for this phase.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {isPhaseTwo && (
                <Badge variant="outline" className="border-emerald-400/70 text-emerald-200 text-[10px] px-2 py-0.5">
                  Phase 2 &middot; Twitch Timer + Mic
                </Badge>
              )}
              {isPhaseFour && (
                <Badge variant="outline" className="border-emerald-400/70 text-emerald-200 text-[10px] px-2 py-0.5">
                  Phase 4 &middot; Priority Selector
                </Badge>
              )}
              <Button
                variant="outline"
                size="sm"
                className="border-emerald-500/70 text-emerald-200 hover:bg-emerald-500/10 hover:text-emerald-50"
                onClick={handleClose}
              >
                Close
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as typeof activeTab)}>
            <TabsList className="grid w-full grid-cols-4 bg-slate-900/80 border border-slate-700/80">
              <TabsTrigger value="settings" className="text-xs">
                Settings
              </TabsTrigger>
              <TabsTrigger value="debug" className="text-xs">
                Status / Stats
              </TabsTrigger>
              <TabsTrigger value="watcher" className="text-xs">
                Watcher
              </TabsTrigger>
              <TabsTrigger value="errors" className="text-xs">
                Errors
              </TabsTrigger>
            </TabsList>

            {/* SETTINGS TAB */}
            <TabsContent value="settings" className="mt-4 space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-2">
                <div className="space-y-0.5">
                  <Label className="text-xs">Enable this phase</Label>
                  <p className="text-[11px] text-slate-400">
                    Turn this phase&apos;s logic on or off without changing the rest of the workflow.
                  </p>
                </div>
                <Switch checked={phaseEnabled} onCheckedChange={setPhaseEnabled} />
              </div>

              {isPhaseTwo ? (
                <>
                  <div className="space-y-3 rounded-lg border border-emerald-500/50 bg-slate-900/90 px-3 py-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">Phase 2 – Twitch Timer</Label>
                      <span className="text-xs font-semibold text-emerald-300">
                        {phase2Timer}s
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mb-1">
                      Controls how long StreamDachi waits for Twitch messages during Phase 2 before
                      picking a message and moving to the next phase.
                    </p>
                    <Slider
                      value={[phase2Timer]}
                      onValueChange={(value) => setPhase2Timer(value[0] ?? 5)}
                      min={5}
                      max={120}
                      step={1}
                      data-testid="slider-phase2-timer"
                    />
                    <div className="flex items-center justify-between pt-1">
                      <Label className="text-xs">Duration preset</Label>
                      <Select
                        value={String(phase2Timer)}
                        onValueChange={(value) => setPhase2Timer(Number(value))}
                      >
                        <SelectTrigger className="h-8 w-40 text-xs">
                          <SelectValue placeholder="Choose duration" />
                        </SelectTrigger>
                        <SelectContent>
                          {PHASE2_TWITCH_TIMER_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={String(option.value)}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label className="text-xs">Phase 2 – Voice Input (Mic)</Label>
                        <p className="text-[11px] text-slate-400">
                          Configure how the mic side of Phase 2 should behave. These settings will be
                          used once the live microphone path is fully wired in.
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className="border-emerald-400/70 text-emerald-200 text-[10px] px-2 py-0.5"
                      >
                        Part 2 &middot; Mic path
                      </Badge>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs">Mic mode</Label>
                      <Select
                        value={phase2MicMode}
                        onValueChange={(value) => setPhase2MicMode(value as Phase2MicMode)}
                      >
                        <SelectTrigger className="h-8 w-52 text-xs">
                          <SelectValue placeholder="Select mic mode" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="muted">Off</SelectItem>
                          <SelectItem value="push-to-talk">Push to Talk (Hold)</SelectItem>
                          <SelectItem value="toggle">Toggle On / Off</SelectItem>
                          <SelectItem value="continuous">Always On (Live)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs">Cooldown before AI replies</Label>
                        <span className="text-xs text-slate-200">{phase2MicDelay}s</span>
                      </div>
                      <Slider
                        value={[phase2MicDelay]}
                        onValueChange={(value) => setPhase2MicDelay(value[0] ?? 1)}
                        min={1}
                        max={10}
                        step={1}
                        data-testid="slider-phase2-mic-delay"
                      />
                      <p className="text-[11px] text-slate-500">
                        Time after you finish speaking before StreamDachi responds. This mirrors the
                        global audio cooldown setting.
                      </p>
                    </div>
                  </div>

                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleResetPhase2}
                      disabled={updateSettingsMutation.isPending}
                      className="border-slate-600 bg-slate-900/80 hover:bg-slate-800 text-slate-100"
                    >
                      Reset Timer
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSavePhase2}
                      disabled={updateSettingsMutation.isPending}
                      className="border-emerald-500/70 bg-emerald-600/80 hover:bg-emerald-500 text-slate-950"
                    >
                      {updateSettingsMutation.isPending ? "Saving..." : "Save Phase 2 Settings"}
                    </Button>
                  </div>
                </>
              ) : isPhaseFour ? (
                <>
                  <div className="grid gap-4 md:grid-cols-[minmax(0,2.1fr)_minmax(0,1.4fr)]">
                  <div className="space-y-3 rounded-lg border border-emerald-500/50 bg-slate-900/90 px-3 py-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">Phase 4 – Priority Selection (Twitch Only)</Label>
                      <Badge variant="outline" className="border-emerald-400/70 text-emerald-200 text-[10px] px-2 py-0.5">
                        Locked #1: Mods
                      </Badge>
                    </div>

                    <p className="text-[11px] text-slate-400">
                      When Phase 3 completes, Phase 4 picks a random message from the highest priority tier currently in the pool.
                      The #1 tier (Moderators) is hard-locked for safety reasons.
                    </p>

                    <div className="space-y-2 rounded-md border border-slate-700/70 bg-slate-950/40 p-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-200">1. Moderators (Locked)</span>
                        <span className="text-[11px] text-slate-400">Weight {phase4Weights.mods}</span>
                      </div>
                      <Slider value={[phase4Weights.mods]} min={phase4Weights.mods} max={phase4Weights.mods} step={1} disabled />
                    </div>

                    <div className="space-y-2">
                      {phase4Order.map((tier) => (
                        <div key={tier} className="flex items-center justify-between gap-2 rounded-md border border-slate-700/70 bg-slate-950/40 p-2">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-200">
                                {tier === "raids" && "Raids"}
                                {tier === "vip" && "VIP"}
                                {tier === "subs_bits" && "Subs / Bits / Redeems"}
                                {tier === "regular" && "Regular Viewers"}
                              </span>
                              <div className="flex items-center gap-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 border-slate-700 bg-slate-900/70 hover:bg-slate-800 text-slate-100"
                                  onClick={() => movePhase4Item(tier, -1)}
                                >
                                  Up
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 border-slate-700 bg-slate-900/70 hover:bg-slate-800 text-slate-100"
                                  onClick={() => movePhase4Item(tier, 1)}
                                >
                                  Down
                                </Button>
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-500">Reorder sets which tier wins when multiple tiers exist.</p>
                          </div>

                          <div className="w-52">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[11px] text-slate-400">Weight</span>
                              <span className="text-[11px] text-slate-200">{phase4Weights[tier] ?? 0}</span>
                            </div>
                            <Slider
                              value={[phase4Weights[tier] ?? 0]}
                              min={0}
                              max={200}
                              step={1}
                              onValueChange={(v) =>
                                setPhase4Weights((prev) => ({ ...prev, [tier]: v[0] ?? 0 }))
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label className="text-xs">Phase 4 – Vibe Scan</Label>
                        <p className="text-[11px] text-slate-400">
                          Optional: quick scan of the pool to decide if chat is mostly greetings vs mixed chatter.
                        </p>
                      </div>
                      <Switch checked={phase4VibeScanEnabled} onCheckedChange={setPhase4VibeScanEnabled} />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs">Greeting threshold</Label>
                        <span className="text-xs text-slate-200">{phase4GreetingThreshold}%</span>
                      </div>
                      <Slider
                        value={[phase4GreetingThreshold]}
                        onValueChange={(v) => setPhase4GreetingThreshold(v[0] ?? 60)}
                        min={10}
                        max={95}
                        step={1}
                        disabled={!phase4VibeScanEnabled}
                      />
                      <p className="text-[11px] text-slate-500">
                        If greetings are at/above this percent, StreamDachi can answer with a general hello.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
                    <Label className="text-xs">Selected Twitch Response</Label>
                    <p className="text-[11px] text-slate-400">
                      This is the current Phase 4 selection. It should persist until the cycle resets at Phase 18.
                    </p>
                    <div className="rounded-md border border-slate-700/70 bg-slate-950/40 p-2">
                      {dachiStatus?.selectedMessage ? (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-emerald-200">@{dachiStatus.selectedMessage.username}</span>
                            <span className="text-[11px] text-slate-400">{new Date(dachiStatus.selectedMessage.timestamp as any).toLocaleTimeString()}</span>
                          </div>
                          <p className="text-[12px] text-slate-100 mt-1 whitespace-pre-wrap break-words">
                            {dachiStatus.selectedMessage.message}
                          </p>
                        </>
                      ) : (
                        <p className="text-[11px] text-slate-500">No selection yet (waiting for Phase 3 completion).</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
  <div className="flex items-center justify-between">
    <div className="space-y-0.5">
      <Label className="text-xs">Twitch response view</Label>
      <p className="text-[11px] text-slate-400">
        When enabled, this phase shows the Dachi Pool responses and the Twitch selected message side by side.
      </p>
    </div>
    <Switch
      checked={showPhase4TwitchResponse}
      onCheckedChange={setShowPhase4TwitchResponse}
    />
  </div>
</div>

<div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      onClick={handleSavePhase4}
                      disabled={updateSettingsMutation.isPending}
                      className="border-emerald-500/70 bg-emerald-600/80 hover:bg-emerald-500 text-slate-950"
                    >
                      {updateSettingsMutation.isPending ? "Saving..." : "Save Phase 4 Settings"}
                    </Button>
                  </div>
                </>

              ) : isPhaseFive ? (
                <>
                  <div className="space-y-3 rounded-lg border border-emerald-500/50 bg-slate-900/90 px-3 py-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs">Text AI Provider</Label>
                        <Badge variant="outline" className="border-emerald-400/70 text-emerald-200 text-[10px] px-2 py-0.5">
                          Phase 5 · Text AI
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Provider used between message selection and the AI call. Groq is wired today; others are stored only.
                      </p>
                    </div>
                    <Select value={phase5TextAiProvider} onValueChange={setPhase5TextAiProvider}>
                      <SelectTrigger className="h-8 w-full text-xs" data-testid="select-phase5-provider-popup">
                        <SelectValue placeholder="Select provider" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="groq">Groq (supported)</SelectItem>
                        <SelectItem value="openai">ChatGPT / OpenAI (placeholder)</SelectItem>
                        <SelectItem value="anthropic">Claude / Anthropic (placeholder)</SelectItem>
                        <SelectItem value="grok">Grok / xAI (placeholder)</SelectItem>
                        <SelectItem value="local">Local / offline model (placeholder)</SelectItem>
                      </SelectContent>
                    </Select>
                    {phase5TextAiProvider !== "groq" && (
                      <p className="text-[11px] text-amber-300 mt-1">
                        Only Groq is wired for now. Other providers are remembered but not called yet.
                      </p>
                    )}
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
                      <Label className="text-xs">Tone preset</Label>
                      <Select value={phase5TonePreset} onValueChange={setPhase5TonePreset}>
                        <SelectTrigger className="h-8 text-xs" data-testid="select-phase5-tone-preset-popup">
                          <SelectValue placeholder="Select tone preset" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Friendly Casual">Friendly Casual</SelectItem>
                          <SelectItem value="Comedic">Comedic</SelectItem>
                          <SelectItem value="Serious">Serious</SelectItem>
                          <SelectItem value="Chaotic Goblin">Chaotic Goblin</SelectItem>
                          <SelectItem value="Wholesome">Wholesome</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
                      <Label className="text-xs">Response prefix</Label>
                      <Input
                        className="h-8 text-xs"
                        value={phase5ResponsePrefix}
                        onChange={(e) => setPhase5ResponsePrefix(e.target.value)}
                        placeholder="Kryreth:"
                      />
                      <p className="text-[11px] text-slate-500">
                        Optional label that appears before Phase 5 responses.
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <Label className="text-xs">Markdown &amp; split mode</Label>
                          <p className="text-[11px] text-slate-400">
                            Control formatting and whether streamer / Twitch text is split.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-[11px] text-slate-200">Allow Markdown</span>
                        <Switch checked={phase5AllowMarkdown} onCheckedChange={setPhase5AllowMarkdown} />
                      </div>
                      <div className="mt-2 space-y-1">
                        <Label className="text-[11px]">Split mode</Label>
                        <Select value={phase5SplitMode} onValueChange={setPhase5SplitMode}>
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="Select split mode" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="single">Single combined reply</SelectItem>
                            <SelectItem value="split_stream_twitch">Split: Streamer + Twitch text</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs">Emojis, humor, sass, emotion</Label>
                        <Badge variant="outline" className="border-slate-600 text-slate-200 text-[10px] px-2 py-0.5">
                          Style
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[11px] text-slate-200">Emojis</span>
                        <Switch checked={phase5EmojiEnabled} onCheckedChange={setPhase5EmojiEnabled} />
                      </div>
                      <div className="space-y-1 mt-2">
                        <Label className="text-[11px]">Emoji frequency ({phase5EmojiFrequency[0]}%)</Label>
                        <Slider value={phase5EmojiFrequency} onValueChange={setPhase5EmojiFrequency} max={100} min={0} step={5} />
                      </div>
                      <div className="space-y-1 mt-2">
                        <Label className="text-[11px]">Humor ({phase5Humor[0]}/100)</Label>
                        <Slider value={phase5Humor} onValueChange={setPhase5Humor} max={100} min={0} step={5} />
                      </div>
                      <div className="space-y-1 mt-2">
                        <Label className="text-[11px]">Sass ({phase5Sass[0]}/100)</Label>
                        <Slider value={phase5Sass} onValueChange={setPhase5Sass} max={100} min={0} step={5} />
                      </div>
                      <div className="space-y-1 mt-2">
                        <Label className="text-[11px]">Emotion ({phase5Emotion[0]}/100)</Label>
                        <Slider value={phase5Emotion} onValueChange={setPhase5Emotion} max={100} min={0} step={5} />
                      </div>

                      <div className="space-y-1 mt-2">
                        <Label className="text-[11px]">Anger ({phase5Anger[0]}/100)</Label>
                        <Slider value={phase5Anger} onValueChange={setPhase5Anger} max={100} min={0} step={5} />
                      </div>
                      <div className="space-y-1 mt-2">
                        <Label className="text-[11px]">Happiness ({phase5Happiness[0]}/100)</Label>
                        <Slider value={phase5Happiness} onValueChange={setPhase5Happiness} max={100} min={0} step={5} />
                      </div>

                      <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/40 p-3 mt-3">
                        <div>
                          <Label className="text-[11px]">Per-user memory</Label>
                          <p className="text-[10px] text-slate-400">Adds user roles + recent message history into AI context.</p>
                        </div>
                        <Switch checked={phase5PerUserContextEnabled} onCheckedChange={setPhase5PerUserContextEnabled} />
                      </div>
                      {phase5PerUserContextEnabled && (
                        <div className="space-y-1 mt-2">
                          <Label className="text-[11px]">Memory depth ({phase5PerUserContextDepth[0]} messages)</Label>
                          <Slider value={phase5PerUserContextDepth} onValueChange={setPhase5PerUserContextDepth} max={20} min={0} step={1} />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
                      <Label className="text-xs">Profanity handling (input)</Label>
                      <Select value={phase5ProfanityHandling} onValueChange={setPhase5ProfanityHandling}>
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder="Select handling" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="allow">Allow</SelectItem>
                          <SelectItem value="replace">Replace</SelectItem>
                          <SelectItem value="block">Block message</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
                      <Label className="text-xs">Profanity limit (output)</Label>
                      <Select value={phase5ProfanityLimitMode} onValueChange={setPhase5ProfanityLimitMode}>
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder="Select limit" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unlimited">Unlimited</SelectItem>
                          <SelectItem value="limited">Limited count</SelectItem>
                          <SelectItem value="none">None allowed</SelectItem>
                        </SelectContent>
                      </Select>
                      {phase5ProfanityLimitMode === "limited" && (
                        <div className="mt-2 space-y-1">
                          <Label className="text-[11px]">Max allowed profanities: {phase5ProfanityLimitCount[0]}</Label>
                          <Slider
                            value={phase5ProfanityLimitCount}
                            onValueChange={setPhase5ProfanityLimitCount}
                            max={10}
                            min={1}
                            step={1}
                          />
                        </div>
                      )}
                      <div className="mt-2 space-y-1">
                        <Label className="text-[11px]">Replacement style</Label>
                        <Select
                          value={phase5ProfanityReplacementStyle}
                          onValueChange={setPhase5ProfanityReplacementStyle}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="Select style" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="silly">Silly / playful</SelectItem>
                            <SelectItem value="symbols">Symbols (@#$%)</SelectItem>
                            <SelectItem value="soften">Softened phrasing</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
                      <Label className="text-xs">Character template</Label>
                      <Textarea
                        className="text-xs"
                        rows={3}
                        value={phase5CharacterTemplate}
                        onChange={(e) => setPhase5CharacterTemplate(e.target.value)}
                        placeholder="High-level character description that Phase 5 should always follow."
                      />
                    </div>
                    <div className="space-y-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
                      <Label className="text-xs">Character notes</Label>
                      <Textarea
                        className="text-xs"
                        rows={3}
                        value={phase5CharacterNotes}
                        onChange={(e) => setPhase5CharacterNotes(e.target.value)}
                        placeholder="Extra notes or edge cases (e.g., ban topics, comfort levels)."
                      />
                    </div>
                  </div>

                  <div className="space-y-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3">
                    <div className="flex items-center justify-between mb-2">
                      <div className="space-y-0.5">
                        <Label className="text-xs">Advanced prompt filters (1–5)</Label>
                        <p className="text-[11px] text-slate-400">
                          Strict extra rules applied to the Phase 5 system prompt.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-lg border border-slate-700/80 bg-slate-950/60 p-2 space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs">Filter 1</Label>
                          <Switch checked={phase5Filter1Enabled} onCheckedChange={setPhase5Filter1Enabled} />
                        </div>
                        <Textarea
                          className="text-xs"
                          rows={3}
                          value={phase5Filter1}
                          onChange={(e) => setPhase5Filter1(e.target.value)}
                          placeholder="Example: Never mention sponsorships."
                        />
                      </div>

                      <div className="rounded-lg border border-slate-700/80 bg-slate-950/60 p-2 space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs">Filter 2</Label>
                          <Switch checked={phase5Filter2Enabled} onCheckedChange={setPhase5Filter2Enabled} />
                        </div>
                        <Textarea
                          className="text-xs"
                          rows={3}
                          value={phase5Filter2}
                          onChange={(e) => setPhase5Filter2(e.target.value)}
                          placeholder="Example: Keep replies under 2 sentences."
                        />
                      </div>

                      <div className="rounded-lg border border-slate-700/80 bg-slate-950/60 p-2 space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs">Filter 3</Label>
                          <Switch checked={phase5Filter3Enabled} onCheckedChange={setPhase5Filter3Enabled} />
                        </div>
                        <Textarea
                          className="text-xs"
                          rows={3}
                          value={phase5Filter3}
                          onChange={(e) => setPhase5Filter3(e.target.value)}
                          placeholder="Example: Avoid internet drama wording."
                        />
                      </div>

                      <div className="rounded-lg border border-slate-700/80 bg-slate-950/60 p-2 space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs">Filter 4</Label>
                          <Switch checked={phase5Filter4Enabled} onCheckedChange={setPhase5Filter4Enabled} />
                        </div>
                        <Textarea
                          className="text-xs"
                          rows={3}
                          value={phase5Filter4}
                          onChange={(e) => setPhase5Filter4(e.target.value)}
                          placeholder="Example: Focus only on chat, never off-stream topics."
                        />
                      </div>

                      <div className="rounded-lg border border-slate-700/80 bg-slate-950/60 p-2 space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs">Filter 5</Label>
                          <Switch checked={phase5Filter5Enabled} onCheckedChange={setPhase5Filter5Enabled} />
                        </div>
                        <Textarea
                          className="text-xs"
                          rows={3}
                          value={phase5Filter5}
                          onChange={(e) => setPhase5Filter5(e.target.value)}
                          placeholder="Example: Any one-off special guardrails for this stream."
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <Button
                      size="sm"
                      onClick={handleSavePhase5}
                      disabled={updateSettingsMutation.isPending}
                      className="border-emerald-500/70 bg-emerald-600/80 hover:bg-emerald-500 text-slate-950"
                    >
                      {updateSettingsMutation.isPending ? "Saving..." : "Save Phase 5 Settings"}
                    </Button>
                  </div>
                </>

              ) : (
                <p className="text-[11px] text-slate-400">
                  This window is currently wired to control the Phase 2 Twitch timer and the Phase 4 priority selector.
                  Other phases will re-use this shell once their specific controls are defined.
                </p>
              )}
            </TabsContent>

            {/* STATUS / STATS TAB */}
            <TabsContent value="debug" className="mt-4 space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-2">
                <div className="space-y-0.5">
                  <Label className="text-xs">Debug logging</Label>
                  <p className="text-[11px] text-slate-400">
                    When enabled, this phase will emit extra debug events into the global log stream.
                  </p>
                </div>
                <Switch checked={debugEnabled} onCheckedChange={setDebugEnabled} />
              </div>

              <div className="rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3 space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Current DachiStream status</Label>
                  {dachiStatus ? (
                    <Badge
                      variant="outline"
                      className="border-emerald-400/70 text-emerald-200 text-[10px] px-2 py-0.5"
                    >
                      {dachiStatus.status}
                    </Badge>
                  ) : (
                    <span className="text-[11px] text-slate-500">Service offline or not initialized</span>
                  )}
                </div>

                {dachiStatus && (
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                    <div>
                      <span className="block text-slate-400">Messages in buffer</span>
                      <span className="font-semibold">{dachiStatus.bufferCount}</span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Seconds until next cycle</span>
                      <span className="font-semibold">{dachiStatus.secondsUntilNextCycle}</span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Last cycle</span>
                      <span className="font-semibold">
                        {dachiStatus.lastCycleTime ? formatTimestamp(dachiStatus.lastCycleTime) : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Next cycle</span>
                      <span className="font-semibold">
                        {dachiStatus.nextCycleTime ? formatTimestamp(dachiStatus.nextCycleTime) : "—"}
                      </span>
                    </div>
                  </div>
                )}

                {dachiStatus?.selectedMessage && (
                  <div className="mt-2 rounded border border-slate-700/80 bg-slate-900/80 px-2 py-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Last selected message</span>
                      {dachiStatus.selectedMessage.username && (
                        <span className="text-emerald-300">
                          @{dachiStatus.selectedMessage.username}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-100 line-clamp-3">
                      {dachiStatus.selectedMessage.message}
                    </p>
                  </div>
                )}

                {dachiStatus?.aiResponse && (
                  <div className="mt-2 rounded border border-slate-700/80 bg-slate-900/80 px-2 py-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Last AI response</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-100 line-clamp-3">
                      {dachiStatus.aiResponse}
                    </p>
                  </div>
                )}

                <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] text-slate-300">
                  <div>
                    <span className="block text-slate-400">Total log entries</span>
                    <span className="font-semibold">{totalLogs}</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Errors</span>
                    <span className="font-semibold text-red-300">{errorLogs.length}</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Non-error events</span>
                    <span className="font-semibold">{Math.max(0, totalLogs - errorLogs.length)}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3 max-h-40 overflow-auto text-[11px] space-y-1">
                {logs.slice(0, 20).map((log, index) => (
                  <div
                    key={index}
                    className="border-b border-slate-800/80 last:border-none pb-1 mb-1 last:mb-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">{formatTimestamp(log.timestamp)}</span>
                      <span className="text-[10px] uppercase tracking-wide text-slate-400">
                        {log.type}
                      </span>
                    </div>
                    <p className="text-slate-100">{log.message}</p>
                  </div>
                ))}
                {logs.length === 0 && (
                  <p className="text-[11px] text-slate-500">
                    No log entries yet. Once the stream is active, this list will show per-cycle
                    events for the StreamDachi engine.
                  </p>
                )}
              </div>
            </TabsContent>

            {/* WATCHER TAB */}
            <TabsContent value="watcher" className="mt-4 space-y-4">
              <div className="rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-xs">Enable watcher for this phase</Label>
                    <p className="text-[11px] text-slate-400">
                      When enabled, this phase&apos;s inputs and outputs will appear in the
                      StreamDachi watcher (live message / voice / pool view).
                    </p>
                  </div>
                  <Switch checked={watcherEnabled} onCheckedChange={setWatcherEnabled} />
                </div>
              </div>

              <div className="rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3 max-h-64 overflow-auto space-y-2 text-[11px]">
                {visibleBuffer.length > 0 ? (
                  visibleBuffer.map((msg) => (
                    <div
                      key={msg.id}
                      className="border-b border-slate-800/80 last:border-none pb-2 mb-2 last:mb-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-semibold text-emerald-300">@{msg.username}</span>
                        <span className="text-[10px] text-slate-500">
                          {formatTimestamp(msg.timestamp ?? null)}
                        </span>
                      </div>
                      <p className="text-slate-100">{msg.message}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-slate-500">
                    No messages are currently in the working pool. Once chat is active and the AI
                    is running, this view will show the live inputs for this phase.
                  </p>
                )}
              </div>
            
{isPhaseFour && showPhase4TwitchResponse && (
  <div className="grid gap-4 md:grid-cols-2">
    <div className="rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3 max-h-64 overflow-auto space-y-2 text-[11px]">
      <div className="flex items-center justify-between mb-1">
        <Label className="text-xs">Dachi Pool – Captured Responses</Label>
        <Badge
          variant="outline"
          className="border-slate-700/80 text-slate-200 text-[10px] px-2 py-0.5"
        >
          {visibleBuffer.length} in pool
        </Badge>
      </div>
      {visibleBuffer.length > 0 ? (
        visibleBuffer
          .slice()
          .reverse()
          .map((msg) => (
            <div
              key={msg.id}
              className="border-b border-slate-800/80 last:border-none pb-2 mb-2 last:mb-0 last:pb-0"
            >
              <div className="flex items-center justify-between mb-0.5">
                <span className="font-semibold text-emerald-300">@{msg.username}</span>
                <span className="text-[10px] text-slate-500">
                  {formatTimestamp(msg.timestamp ?? null)}
                </span>
              </div>
              <p className="text-slate-100 text-sm break-words">{msg.message}</p>
            </div>
          ))
      ) : (
        <p className="text-[11px] text-slate-500">
          No messages are currently in the Dachi Pool for this phase.
        </p>
      )}
    </div>

    <div className="rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-3 space-y-2 text-[11px]">
      <div className="flex items-center justify-between">
        <Label className="text-xs">Twitch Selected Message</Label>
        {selectedMessageText && (
          <Badge
            variant="outline"
            className="border-emerald-400/70 text-emerald-200 text-[10px] px-2 py-0.5"
          >
            Active
          </Badge>
        )}
      </div>
      <div className="rounded-md border border-slate-700/80 bg-slate-950/60 px-3 py-2 min-h-[64px]">
        {selectedMessageText ? (
          <p className="text-sm text-slate-100 break-words">{selectedMessageText}</p>
        ) : (
          <p className="text-[11px] text-slate-500">
            No selection yet (waiting for Phase 3 completion).
          </p>
        )}
      </div>
    </div>
  </div>
)}
</TabsContent>

            {/* ERRORS TAB */}
            <TabsContent value="errors" className="mt-4 space-y-3">
              <p className="text-[11px] text-slate-300">
                Error output for <span className="font-semibold text-emerald-300">{phaseName}</span>.
                This view shows validation issues and runtime errors coming from the DachiStream
                engine. Entries are pulled from the shared DachiStream log feed.
              </p>

              <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-3 max-h-64 overflow-auto text-[11px] space-y-2">
                {errorLogs.length > 0 ? (
                  errorLogs.map((log, index) => (
                    <div
                      key={index}
                      className="border-b border-red-900/50 last:border-none pb-2 mb-2 last:mb-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-red-200 font-semibold">
                          {formatTimestamp(log.timestamp)}
                        </span>
                        <Badge
                          variant="outline"
                          className="border-red-400/70 text-red-200 text-[10px] px-2 py-0.5"
                        >
                          {log.type}
                        </Badge>
                      </div>
                      <p className="text-red-100 mt-1">{log.message}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-red-100/80">
                    No errors have been recorded yet for this phase. Once the system encounters
                    validation or runtime issues, they will be listed here with timestamps and
                    details.
                  </p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
