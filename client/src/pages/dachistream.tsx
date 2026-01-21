import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import WorkflowChart, { WorkflowStage, StageStatus } from "@/components/workflow-chart";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useTextToSpeech } from "@/hooks/use-text-to-speech";
import { Volume2 } from "lucide-react";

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


interface Phase1ErrorEntryDto {
  timestamp: string;
  message: string;
  source?: string;
  code?: string;
  location?: string;
  stack?: string;
}

interface Phase1DiagnosticsDto {
  checks: {
    id: string;
    label: string;
    ok: boolean;
    severity: "info" | "warning" | "error";
    details?: string;
  }[];
  errors: Phase1ErrorEntryDto[];
}

interface DachiStreamStatusDto {
  status: string;
  bufferCount: number;
  lastCycleTime: string | null;
  nextCycleTime: string | null;
  secondsUntilNextCycle: number;
  cycleIntervalSeconds?: number;
  noResponseRetryCount?: number;
  noResponseMaxRetries?: number;
  selectedMessage: any | null;
  aiResponse: any | null;
  error: any | null;
}

interface DachiStreamLogDto {
  timestamp: string;
  type: string;
  message: string;
  data?: any;
}

interface DachiBufferMessageDto {
  id?: number | string;
  username: string;
  message: string;
  timestamp?: string;
  createdAt?: string;
}

export default function DachiStream() {
  const { toast } = useToast();
  const tts = useTextToSpeech();
  
  // DachiStream settings
  const [topicAllowlist, setTopicAllowlist] = useState<string[]>(["gaming", "anime", "chatting"]);
  const [topicBlocklist, setTopicBlocklist] = useState<string[]>(["politics", "religion"]);
  const [useDatabasePersonalization, setUseDatabasePersonalization] = useState(true);
  const [streamerVoiceOnlyMode, setStreamerVoiceOnlyMode] = useState(false);
  const [dachiastreamSelectionStrategy, setDachiastreamSelectionStrategy] = useState("most_active");
  const [dachiastreamAutoSendToChat, setDachiastreamAutoSendToChat] = useState(false);
  const [dachiastreamCycleInterval, setDachiastreamCycleInterval] = useState([15]);
  
  // DachiPool settings
  const [dachipoolEnabled, setDachipoolEnabled] = useState(true);
  const [dachipoolMaxChars, setDachipoolMaxChars] = useState([1000]);
  const [dachipoolEnergy, setDachipoolEnergy] = useState("Balanced");
  const [dachipoolMode, setDachipoolMode] = useState("Auto");
  const [dachipoolNoResponseMaxRetries, setDachipoolNoResponseMaxRetries] = useState([2]);
  const [dachipoolShoutoutCooldownHours, setDachipoolShoutoutCooldownHours] = useState([24]);
  const [autoShoutoutsEnabled, setAutoShoutoutsEnabled] = useState(true);
  
  // TTS settings
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [ttsVoice, setTtsVoice] = useState<string | null>(null);
  const [ttsPitch, setTtsPitch] = useState([10]); // 5-20, divide by 10 for 0.5-2.0
  const [ttsRate, setTtsRate] = useState([10]); // 5-20, divide by 10 for 0.5-2.0
  const [ttsVolume, setTtsVolume] = useState([10]); // 0-10, divide by 10 for 0.0-1.0

  // Stage 1 voice controls (mic mode + reply spacing)
  const [voiceMicMode, setVoiceMicMode] = useState<"off" | "hold" | "toggle" | "live">("off");
  const [voiceBufferSeconds, setVoiceBufferSeconds] = useState([3]);

  const WORKFLOW_ORDER: WorkflowStage[] = [
    "pool-timer",
    "pool-collect",
    "message-selected",
    "message-saved",
    "voice-mode",
    "voice-input",
    "voice-buffer",
  ];

  const currentStage: WorkflowStage = (() => {
    // Default: timer is ready but nothing active yet
    let stage: WorkflowStage = "pool-timer";

    // Pool path progression
    if (dachipoolEnabled) {
      stage = "pool-collect";
    }

    // Voice path takes priority visually if mic is enabled
    if (voiceMicMode !== "off") {
      stage = "voice-mode";

      // If we have a buffer window configured, show the final voice buffer node
      if (voiceBufferSeconds[0] > 0) {
        stage = "voice-buffer";
      } else {
        stage = "voice-input";
      }
    }

    return stage;
  })();

    
const { data: dachiStreamStatus } = useQuery<DachiStreamStatusDto>({
  queryKey: ["/api/dachistream/status"],
  refetchInterval: 1500,
});

const { data: dachiStreamLogs } = useQuery<DachiStreamLogDto[]>({
  queryKey: ["/api/dachistream/logs"],
  refetchInterval: 1500,
});

const { data: dachiBufferMessages } = useQuery<DachiBufferMessageDto[]>({
  queryKey: ["/api/dachistream/buffer"],
  refetchInterval: 1000,
});

  
const phaseErrors = useMemo(() => {
  const map: Record<string, any[]> = {};
  const phaseTitle = "DachiStream Errors";
  const errors = (dachiStreamLogs ?? []).filter((log) => log.type === "error");
  map[phaseTitle] = errors.map((entry) => ({
    timestamp: entry.timestamp,
    message: entry.message,
    source: "dachistream",
    code: "error",
    location: "",
    stack: entry.data?.error?.stack,
  }));
  return map;
}, [dachiStreamLogs]);


  
const phaseStats = useMemo(() => {
  const map: Record<string, any> = {};
  map["DachiStream"] = {
    bufferCount: dachiStreamStatus?.bufferCount ?? (dachiBufferMessages?.length ?? 0),
    secondsUntilNextCycle: dachiStreamStatus?.secondsUntilNextCycle ?? null,
    status: dachiStreamStatus?.status ?? "unknown",
  };
  return map;
}, [dachiStreamStatus, dachiBufferMessages]);

const latestSelectionLog = useMemo(() => {
  const selections = (dachiStreamLogs ?? []).filter((log) => log.type === "selection" && log.data?.username && log.data?.message);
  if (selections.length === 0) return null;
  return selections.reduce((latest, current) => {
    const a = new Date(latest.timestamp).getTime();
    const b = new Date(current.timestamp).getTime();
    return b > a ? current : latest;
  }, selections[0]);
}, [dachiStreamLogs]);

const latestAIResponseLog = useMemo(() => {
  const responses = (dachiStreamLogs ?? []).filter((log) => log.type === "ai_response" && (log.data?.fullResponse || log.message));
  if (responses.length === 0) return null;
  return responses.reduce((latest, current) => {
    const a = new Date(latest.timestamp).getTime();
    const b = new Date(current.timestamp).getTime();
    return b > a ? current : latest;
  }, responses[0]);
}, [dachiStreamLogs]);

const selectedMessageText = latestSelectionLog ? `${latestSelectionLog.data.username}: ${latestSelectionLog.data.message}` : undefined;
const aiResponseText = latestAIResponseLog ? (latestAIResponseLog.data?.fullResponse ?? latestAIResponseLog.message) : undefined;

const retriesExhausted =
  (dachiStreamStatus?.noResponseMaxRetries ?? 0) > 0 &&
  (dachiStreamStatus?.noResponseRetryCount ?? 0) >=
    (dachiStreamStatus?.noResponseMaxRetries ?? 0) &&
  (dachiStreamStatus?.secondsUntilNextCycle ?? 0) <= 0;



  const effectiveCurrentStage: WorkflowStage = useMemo(() => {
    let stage = currentStage;

    const status = dachiStreamStatus?.status;
    const secondsLeft = dachiStreamStatus?.secondsUntilNextCycle ?? null;
    const hasSelection = !!selectedMessageText || retriesExhausted;
if (dachipoolEnabled) {
      // While we're actively collecting responses, keep Phase 3 active.
      if (status === "collecting" && (secondsLeft === null || secondsLeft > 0) && !hasSelection) {
        stage = "pool-collect";
      }

      // Once a message has been selected for this cycle, treat Phase 3 as completed
      // and immediately enter the post-selection stage (Phase 5),
      // regardless of AI status.
      if (hasSelection) {
        stage = "message-saved";
      }
}

    return stage;
  }, [currentStage, dachiStreamStatus, selectedMessageText, dachipoolEnabled]);

  const stageStatuses: Record<WorkflowStage, StageStatus> = useMemo(() => {
    const currentIndex = WORKFLOW_ORDER.indexOf(effectiveCurrentStage);

    return WORKFLOW_ORDER.reduce((acc, stage) => {
      const index = WORKFLOW_ORDER.indexOf(stage);

      let status: StageStatus = "idle";
      if (index < currentIndex) {
        status = "success";
      } else if (index === currentIndex) {
        status = "active";
      }

      acc[stage] = status;
      return acc;
    }, {} as Record<WorkflowStage, StageStatus>);
  }, [effectiveCurrentStage]);






  /**
   * Stage 1 – StreamDachi input pipeline (matches the workflow diagram)
   *
   * Pool path:
   *   pool-timer      -> pool-collect -> message-selected -> message-saved
   *
   * Voice path (runs in parallel and can pause the pool):
   *   voice-mode      -> voice-input  -> voice-buffer     -> message-saved
   *
   * Driven by:
   *   - dachipoolEnabled / dachiastreamCycleInterval
   *   - dachiastreamAutoSendToChat / ttsEnabled
   *   - voiceMicMode / voiceBufferSeconds
   */
  const { data: settings } = useQuery<Settings[]>({
    queryKey: ["/api/settings"],
  });

  useEffect(() => {
    if (settings && settings.length > 0) {
      const setting = settings[0];
      setTopicAllowlist(setting.topicAllowlist || ["gaming", "anime", "chatting"]);
      setTopicBlocklist(setting.topicBlocklist || ["politics", "religion"]);
      setUseDatabasePersonalization(setting.useDatabasePersonalization ?? true);
      setStreamerVoiceOnlyMode(setting.streamerVoiceOnlyMode ?? false);
      setDachiastreamSelectionStrategy(setting.dachiastreamSelectionStrategy || "most_active");
      setDachiastreamAutoSendToChat(setting.dachiastreamAutoSendToChat ?? false);
      setDachiastreamCycleInterval([setting.dachiastreamCycleInterval || 15]);
      
      setDachipoolEnabled(setting.dachipoolEnabled ?? true);
      setDachipoolMaxChars([setting.dachipoolMaxChars || 1000]);
      setDachipoolEnergy(setting.dachipoolEnergy || "Balanced");
      setDachipoolMode(setting.dachipoolMode || "Auto");
      setDachipoolShoutoutCooldownHours([setting.dachipoolShoutoutCooldownHours || 24]);
      setAutoShoutoutsEnabled(setting.autoShoutoutsEnabled ?? true);
      
      setTtsEnabled(setting.ttsEnabled ?? false);
      setTtsVoice(setting.ttsVoice || null);
      setTtsPitch([setting.ttsPitch || 10]);
      setTtsRate([setting.ttsRate || 10]);
      setTtsVolume([setting.ttsVolume || 10]);

      // Stage 1 voice controls mirror the global audio mic mode + cooldown
      const micMode = (setting.audioMicMode || "muted") as string;
      if (micMode === "push-to-talk") {
        setVoiceMicMode("hold");
      } else if (micMode === "continuous") {
        setVoiceMicMode("live");
      } else if (micMode === "toggle") {
        setVoiceMicMode("toggle");
      } else {
        setVoiceMicMode("off");
      }

      setVoiceBufferSeconds([setting.audioCooldownBetweenReplies ?? 3]);
    }
  }, []);

  const updateSettingsMutation = useMutation({
    mutationFn: async (newSettings: Partial<Settings>) => {
      if (!settings || settings.length === 0) {
        throw new Error("No settings found");
      }
      return await apiRequest("PATCH", `/api/settings/${settings[0].id}`, newSettings);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: "Settings updated",
        description: "StreamDachi AI settings have been saved successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to update settings: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updateSettingsMutation.mutate({
      topicAllowlist,
      topicBlocklist,
      useDatabasePersonalization,
      streamerVoiceOnlyMode,
      dachiastreamSelectionStrategy,
      dachiastreamAutoSendToChat,
      dachiastreamCycleInterval: dachiastreamCycleInterval[0],
      dachipoolEnabled,
      dachipoolMaxChars: dachipoolMaxChars[0],
      dachipoolEnergy,
      dachipoolMode,
      dachipoolNoResponseMaxRetries: dachipoolNoResponseMaxRetries[0],
      dachipoolShoutoutCooldownHours: dachipoolShoutoutCooldownHours[0],
      autoShoutoutsEnabled,
      ttsEnabled,
      ttsVoice,
      ttsPitch: ttsPitch[0],
      ttsRate: ttsRate[0],
      ttsVolume: ttsVolume[0],

      // Stage 1 voice mirrors to core audio settings
      audioMicMode:
        voiceMicMode === "hold"
          ? "push-to-talk"
          : voiceMicMode === "live"
          ? "continuous"
          : voiceMicMode === "toggle"
          ? "toggle"
          : "muted",
      audioCooldownBetweenReplies: voiceBufferSeconds[0],
    });
  };

  const handleTestTTS = () => {
    tts.updateSettings({
      enabled: true,
      voice: ttsVoice,
      pitch: ttsPitch[0] / 10,
      rate: ttsRate[0] / 10,
      volume: ttsVolume[0] / 10,
    });
    tts.speak("Welcome to StreamDachi! This is a test of the text to speech system.");
    toast({
      title: "Testing TTS",
      description: "Playing test message...",
    });
  };

  
  return (
    <div className="p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <WorkflowChart
          currentStage={effectiveCurrentStage}
          stageStatuses={stageStatuses}
          twitchTimerSeconds={dachiastreamCycleInterval[0]}
          twitchTimerSecondsLeft={dachiStreamStatus?.secondsUntilNextCycle}
          phase3NoResponseRetryCount={dachiStreamStatus?.noResponseRetryCount}
          phase3NoResponseMaxRetries={dachiStreamStatus?.noResponseMaxRetries}
          phaseErrors={phaseErrors}
          phaseStats={phaseStats}
          selectedMessageText={selectedMessageText}
          aiResponseText={aiResponseText}
          dachiBufferMessages={dachiBufferMessages}
        />

        <div className="grid gap-6 lg:grid-cols-2">
          

          <Card data-testid="card-phase3-pool" className="h-fit">
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Dachi Pool</CardTitle>
              <CardDescription>Captured Twitch responses (auto-resets each cycle).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">
                  Status: {dachiStreamStatus?.status ?? "unknown"}
                </Badge>
                <Badge variant="outline">
                  Buffer: {(dachiBufferMessages?.length ?? dachiStreamStatus?.bufferCount ?? 0)}
                </Badge>
                <Badge variant="outline">
                  Next: {dachiStreamStatus?.secondsUntilNextCycle ?? "—"}s
                </Badge>
              </div>

              <div className="space-y-2">
                <Label className="text-xs">Selected Message</Label>
                <div className="rounded-md border p-3 text-sm">
                  {selectedMessageText ? (
                    <div className="space-y-1">
                      <div className="font-semibold">Current Selection</div>
                      <div className="text-muted-foreground break-words">{selectedMessageText}</div>
                    </div>
                  ) : retriesExhausted ? (
                    <div className="text-xs text-muted-foreground">
                      No response recorded. Max retries reached with no Twitch responses.
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">No selection yet.</div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs">No-response retries (Phase 3)</Label>
                <div className="flex items-center gap-3">
                  <Slider
                    value={dachipoolNoResponseMaxRetries}
                    onValueChange={setDachipoolNoResponseMaxRetries}
                    min={0}
                    max={5}
                    step={1}
                  />
                  <div className="w-10 text-right text-xs tabular-nums">
                    {dachipoolNoResponseMaxRetries[0]}
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  If no Twitch responses are captured when the timer hits 0, Phase 3 will retry this many times.
                  After the final retry, the selection becomes "No Twitch response" and the AI continues.
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs">Captured Responses</Label>
                <ScrollArea className="h-[520px] rounded-md border">
                  <div className="space-y-2 p-3">
                    {(dachiBufferMessages ?? []).length === 0 ? (
                      <div className="text-xs text-muted-foreground">No messages captured yet.</div>
                    ) : (
                      (dachiBufferMessages ?? []).slice().reverse().map((msg, idx) => (
                        <div key={String(msg.id ?? idx)} className="rounded-md bg-muted/40 p-2">
                          <div className="text-xs font-semibold">{msg.username}</div>
                          <div className="text-sm break-words">{msg.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}