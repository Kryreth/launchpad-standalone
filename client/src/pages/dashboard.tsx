import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest, getQueryFn } from "@/lib/queryClient";
import type { ChatMessage, AiAnalysis, Settings, ModerationAction } from "@shared/schema";
import { 
  ChatBubbleLeftRightIcon, 
  CpuChipIcon, 
  ShieldCheckIcon, 
  UsersIcon 
} from "@heroicons/react/24/outline";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";

interface TwitchStatus {
  connected: boolean;
  channel: string | null;
  messageCount: number;
  followerCount?: number;
  subscriberCount?: number;
}

interface TwitchMetrics {
  followerCount: number;
  subscriberCount: number;
}

interface AuthenticatedUser {
  id: string;
  twitchUsername: string;
  twitchDisplayName: string;
  twitchProfileImageUrl: string | null;
}

export default function Dashboard() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("today");
  const [activeDetailModal, setActiveDetailModal] = useState<string | null>(null);

  const { data: messages = [], isLoading: messagesLoading } = useQuery<ChatMessage[]>({
    queryKey: ["/api/messages"],
  });

  const { data: analyses = [], isLoading: analysesLoading } = useQuery<AiAnalysis[]>({
    queryKey: ["/api/analyses"],
  });

  const { data: moderationActions = [], isLoading: moderationActionsLoading } = useQuery<ModerationAction[]>({
    queryKey: ["/api/moderation-actions"],
  });

  const { data: settingsList = [] } = useQuery<Settings[]>({
    queryKey: ["/api/settings"],
  });

  const settings = settingsList[0];

  const { data: twitchStatus } = useQuery<TwitchStatus>({
    queryKey: ["/api/twitch/status"],
    refetchInterval: 3000,
  });

const LS_PINNED_APPS = "launchpad_pinned_apps_v1";
const LS_DASH_HIDDEN = "launchpad_dashboard_hidden_v1";

type DashboardLaunchPadApp = {
  id: string;
  name: string;
  category?: string;
  processNames?: string[];
  downloadUrl?: string;
  launchExeCandidates?: string[];
  launchProtocolUrl?: string;
};

const DEFAULT_PINNED_APPS: DashboardLaunchPadApp[] = [
  {
    id: "obs",
    name: "OBS Studio",
    category: "Streaming",
    processNames: ["obs64.exe", "obs32.exe"],
    downloadUrl: "https://obsproject.com/download",
    launchExeCandidates: [
      "%ProgramFiles%\\obs-studio\\bin\\64bit\\obs64.exe",
      "%ProgramFiles(x86)%\\obs-studio\\bin\\64bit\\obs64.exe",
      "%ProgramFiles%\\obs-studio\\bin\\32bit\\obs32.exe",
      "%ProgramFiles(x86)%\\obs-studio\\bin\\32bit\\obs32.exe"
    ],
  },
  {
    id: "vtube-studio",
    name: "VTube Studio",
    category: "VTuber",
    processNames: ["VTube Studio.exe"],
    downloadUrl: "https://store.steampowered.com/app/1325860/VTube_Studio/",
    launchProtocolUrl: "steam://rungameid/1325860",
  },
  {
    id: "mixitup",
    name: "Mix It Up",
    category: "Automation & Chat",
    processNames: ["MixItUp.exe"],
    downloadUrl: "https://mixitupapp.com/",
    launchExeCandidates: [
      "%LocalAppData%\\Programs\\MixItUp\\MixItUp.exe",
      "%ProgramFiles%\\Mix It Up\\MixItUp.exe",
      "%ProgramFiles(x86)%\\Mix It Up\\MixItUp.exe"
    ],
  },
];

const [pinnedApps, setPinnedApps] = useState<DashboardLaunchPadApp[]>(DEFAULT_PINNED_APPS);
const [hiddenApps, setHiddenApps] = useState<Record<string, boolean>>({});

useEffect(() => {
  try {
    const raw = localStorage.getItem(LS_PINNED_APPS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .filter((a) => a && typeof a === "object" && typeof a.id === "string" && typeof a.name === "string")
          .map((a) => ({
            id: String(a.id),
            name: String(a.name),
            category: typeof a.category === "string" ? a.category : undefined,
            processNames: Array.isArray(a.processNames) ? a.processNames : undefined,
            downloadUrl: typeof a.downloadUrl === "string" ? a.downloadUrl : undefined,
            launchExeCandidates: Array.isArray(a.launchExeCandidates) ? a.launchExeCandidates : undefined,
            launchProtocolUrl: typeof a.launchProtocolUrl === "string" ? a.launchProtocolUrl : undefined,
          })) as DashboardLaunchPadApp[];
        if (cleaned.length > 0) setPinnedApps(cleaned);
      }
    }
  } catch {
    // ignore
  }

  try {
    const rawHidden = localStorage.getItem(LS_DASH_HIDDEN);
    if (rawHidden) {
      const parsedHidden = JSON.parse(rawHidden);
      if (parsedHidden && typeof parsedHidden === "object") setHiddenApps(parsedHidden);
    }
  } catch {
    // ignore
  }
}, []);

const activePinnedApps = useMemo(
  () => pinnedApps.filter((a) => !hiddenApps[a.id]),
  [pinnedApps, hiddenApps]
);

const pinnedProcessNamesParam = useMemo(() => {
  const all = new Set<string>();
  for (const a of activePinnedApps) {
    for (const p of a.processNames || []) all.add(p);
  }
  return Array.from(all).join(",");
}, [activePinnedApps]);

const { data: pinnedProcessStatus } = useQuery<{ ok: boolean; statuses: Record<string, boolean> }>({
  queryKey: [`/api/system/process-status?names=${encodeURIComponent(pinnedProcessNamesParam)}`],
  enabled: pinnedProcessNamesParam.length > 0,
  refetchInterval: 5000,
  staleTime: 0,
});

const isPinnedAppRunning = (app: DashboardLaunchPadApp) => {
  const statuses = pinnedProcessStatus?.statuses || {};
  const names = app.processNames || [];
  return names.some((p) => statuses[p] === true);
};

const setAppVisible = (appId: string, visible: boolean) => {
  setHiddenApps((prev) => {
    const next = { ...prev, [appId]: !visible };
    try {
      localStorage.setItem(LS_DASH_HIDDEN, JSON.stringify(next));
    } catch {
      // ignore
    }
    return next;
  });
};

const launchPinnedApp = async (app: DashboardLaunchPadApp) => {
  try {
    const payload = app.launchProtocolUrl
      ? { protocolUrl: app.launchProtocolUrl }
      : { exeCandidates: app.launchExeCandidates || [] };

    const res = await apiRequest("POST", "/api/system/launch", payload);
    const json = await res.json();

    if (json?.ok) {
      toast({ title: "LaunchPad", description: `Launched ${app.name}.` });
      return;
    }

    if (app.downloadUrl) {
      try {
        window.open(app.downloadUrl, "_blank", "noopener,noreferrer");
      } catch {
        // ignore
      }
      toast({
        title: "LaunchPad",
        description: `${app.name} not found. Opened the installer page instead.`,
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "LaunchPad",
      description: `Could not launch ${app.name}.`,
      variant: "destructive",
    });
  } catch {
    toast({
      title: "LaunchPad",
      description: `Failed to launch ${app.name}.`,
      variant: "destructive",
    });
  }
};
  const { data: authenticatedUser } = useQuery<AuthenticatedUser | null>({
    queryKey: ["/api/auth/user"],
    queryFn: getQueryFn<AuthenticatedUser | null>({ on401: "returnNull" }),
    retry: false,
  });

  const { data: twitchMetrics } = useQuery<TwitchMetrics>({
    queryKey: ["/api/twitch/metrics"],
    enabled: !!authenticatedUser,
    refetchInterval: 60000,
  });

  const connectMutation = useMutation({
    mutationFn: async () => {
      // Require a logged-in Twitch user before attempting to connect chat
      if (!authenticatedUser?.twitchUsername) {
        throw new Error("Please log in with Twitch first.");
      }

      const response = await fetch("/api/twitch/connect", {
        method: "POST",
        body: JSON.stringify({
          channel: authenticatedUser.twitchUsername,
          username: authenticatedUser.twitchUsername,
        }),
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        let errorMessage = "Failed to connect to Twitch";

        try {
          const error = await response.json();
          if (typeof (error as any)?.message === "string") {
            errorMessage = (error as any).message;
          } else if (typeof (error as any)?.error === "string") {
            errorMessage = (error as any).error;
          }
        } catch {
          // ignore JSON parse errors and fall back to default message
        }

        throw new Error(errorMessage);
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Connected!",
        description: "Successfully connected to Twitch chat",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/twitch/status"] });
    },
    onError: (error: any) => {
      toast({
        title: "Connection failed",
        description: error.message || "Failed to connect to Twitch",
        variant: "destructive",
      });
    },
  });

  const startStreamSessionMutation = useMutation({
    mutationFn: async () => {
      // Hit a dedicated endpoint that safely creates/updates the settings row
      // and sets streamSessionStarted without strict insert validation.
      return await apiRequest("POST", "/api/dashboard/reset-session", {});
    },
    onSuccess: () => {
      toast({
        title: "Dashboard reset",
        description: "Metrics have been reset for a new stream session.",
      });
      // Refresh settings so streamSessionStarted is updated locally
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to reset dashboard",
        description: error?.message || "Failed to reset stream session.",
        variant: "destructive",
      });
    },
  });

  const streamSessionStarted = settings?.streamSessionStarted ? new Date(settings.streamSessionStarted) : null;

  const todayMessages = streamSessionStarted 
    ? messages.filter((m) => new Date(m.timestamp) >= streamSessionStarted)
    : messages;

  const missedMessages = streamSessionStarted 
    ? messages.filter((m) => new Date(m.timestamp) < streamSessionStarted)
    : [];

  const todayAnalyses = streamSessionStarted
    ? analyses.filter((a) => new Date(a.timestamp) >= streamSessionStarted)
    : analyses;

  const missedAnalyses = streamSessionStarted
    ? analyses.filter((a) => new Date(a.timestamp) < streamSessionStarted)
    : [];

  const todayModerationActions = streamSessionStarted
    ? moderationActions.filter((a) => new Date(a.timestamp) >= streamSessionStarted)
    : moderationActions;

  const missedModerationActions = streamSessionStarted
    ? moderationActions.filter((a) => new Date(a.timestamp) < streamSessionStarted)
    : [];

  const currentMessages = activeTab === "today" ? todayMessages : missedMessages;
  const currentAnalyses = activeTab === "today" ? todayAnalyses : missedAnalyses;
  const currentModerationActions = activeTab === "today" ? todayModerationActions : missedModerationActions;

  const totalMessages = currentMessages.length;
  const aiAnalyzed = currentAnalyses.length;
  const uniqueUsers = new Set(currentMessages.map((m) => m.username)).size;
  const moderationActionsCount = currentModerationActions.length;

  const positiveMessages = currentAnalyses.filter((a) => a.sentiment === "positive").length;
  const negativeMessages = currentAnalyses.filter((a) => a.sentiment === "negative").length;

  const sentimentData = [
    { name: "Positive", value: positiveMessages, color: "hsl(var(--chart-2))" },
    { name: "Neutral", value: currentAnalyses.length - positiveMessages - negativeMessages, color: "hsl(var(--chart-3))" },
    { name: "Negative", value: negativeMessages, color: "hsl(var(--destructive))" },
  ];

  const hourlyData = currentMessages.reduce((acc, msg) => {
    const hour = new Date(msg.timestamp).getHours();
    const existing = acc.find((d) => d.hour === hour);
    if (existing) {
      existing.count++;
    } else {
      acc.push({ hour, count: 1 });
    }
    return acc;
  }, [] as { hour: number; count: number }[]).sort((a, b) => a.hour - b.hour);

  const recentMessages = [...currentMessages].reverse().slice(0, 20);

  const userMessageCounts = currentMessages.reduce((acc, msg) => {
    acc[msg.username] = (acc[msg.username] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const activeUsers = Object.entries(userMessageCounts)
    .map(([username, count]) => ({ username, count }))
    .sort((a, b) => b.count - a.count);

  const toxicMessages = currentAnalyses.filter((a) => a.toxicity).length;

  const categoryDistribution = currentAnalyses.reduce((acc, analysis) => {
    const categories = analysis.categories || ["general"];
    categories.forEach(category => {
      acc[category] = (acc[category] || 0) + 1;
    });
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="p-6 space-y-6">
      {/* Header with Twitch Connection on the right */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground" data-testid="page-title-dashboard">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time analytics and insights for your Twitch chat
          </p>
        </div>

        {/* Twitch Connection - Top Right */}
                  <div className="flex flex-col items-end gap-3">
            <Card data-testid="card-twitch-connection" className="w-auto min-w-[300px]">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base font-semibold">Twitch</CardTitle>
                  <div className="flex items-center gap-2">
                    {twitchStatus?.connected ? (
                      <Badge variant="secondary" className="gap-2" data-testid="badge-connected">
                        <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                        Connected
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="gap-2" data-testid="badge-disconnected">
                        <div className="h-2 w-2 rounded-full bg-muted-foreground" />
                        Disconnected
                      </Badge>
                    )}
                    {!twitchStatus?.connected && (
                      <Button
                        onClick={() => {
                          if (!authenticatedUser) {
                            const popup = window.open(
                              "/api/auth/twitch",
                              "twitchAuth",
                              "width=800,height=900,menubar=no,toolbar=no"
                            );
                            if (!popup) {
                              window.location.href = "/api/auth/twitch";
                            }
                            return;
                          }
                          connectMutation.mutate();
                        }}
                        disabled={connectMutation.isPending}
                        size="sm"
                        className="h-7 px-3"
                        data-testid="button-connect-chat"
                      >
                        {!authenticatedUser
                          ? "Login with Twitch"
                          : connectMutation.isPending
                          ? "Connecting..."
                          : "Connect"}
                      </Button>
                    )}

                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm font-medium">
                  {authenticatedUser?.twitchDisplayName ?? settings?.twitchUsername ?? "Not connected"}
                </p>
                {twitchStatus?.connected && (
                  <>
                    <p className="text-xs text-muted-foreground">
                      Followers: {twitchMetrics?.followerCount ?? 0}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Subs: {twitchMetrics?.subscriberCount ?? 0}
                    </p>
                  </>
                )}
                {twitchStatus?.connected ? (
                  <p className="text-xs text-muted-foreground">
                    {todayMessages.length} messages received
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Not connected to chat
                  </p>
                )}
              </CardContent>
            </Card>

<Card data-testid="card-streamer-apps" className="w-auto min-w-[340px]">
  <CardHeader className="pb-3">
    <div className="flex items-center justify-between gap-2">
      <CardTitle className="text-base font-semibold">LaunchPad</CardTitle>
      <Button asChild variant="secondary" size="sm">
        <Link href="/tools/launchpad">Manage</Link>
      </Button>
    </div>
  </CardHeader>

  <CardContent className="pt-0 space-y-3">
    {pinnedApps.length === 0 ? (
      <div className="text-sm text-muted-foreground">
        No apps pinned. Open Manage to pick your apps.
      </div>
    ) : (
      <div className="space-y-2">
        {pinnedApps.map((app) => {
          const enabled = !hiddenApps[app.id];
          const running = enabled ? isPinnedAppRunning(app) : false;
          return (
            <div
              key={app.id}
              className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Checkbox
                  checked={!hiddenApps[app.id]}
                  onCheckedChange={(v) => setAppVisible(app.id, Boolean(v))}
                  aria-label={`Show ${app.name} on dashboard`}
                />
                <span
                  className={[
                    "inline-block h-2.5 w-2.5 rounded-full border border-border",
                    running ? "bg-emerald-400" : "bg-muted-foreground/40",
                  ].join(" ")}
                  title={enabled ? (running ? "Running" : "Not running") : "Disabled"}
                />
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{app.name}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {enabled ? (running ? "Running" : "Not running") : "Disabled"}
                  </div>
                </div>
              </div>

              <Button
                size="sm"
                variant={running ? "secondary" : "default"}
                disabled={running || !enabled}
                onClick={() => launchPinnedApp(app)}
              >
                {running ? "Online" : (enabled ? "Launch" : "Disabled")}
              </Button>
            </div>
          );
        })}
      </div>
    )}

    <p className="text-xs text-muted-foreground">
      This checks if each app is running. If it&apos;s not, hit <span className="font-medium">Launch</span>.
      If StreamDachi can&apos;t find the app, it will open the official installer page.
    </p>
  </CardContent>
</Card>
            <Card className="w-auto min-w-[300px]">
              <CardContent className="py-3">
                <Button
                  size="sm"
                  onClick={() => startStreamSessionMutation.mutate()}
                  disabled={startStreamSessionMutation.isPending}
                  className="w-full"
                >
                  {startStreamSessionMutation.isPending ? "Resetting..." : "Reset Dashboard"}
                </Button>
              </CardContent>
            </Card>
          </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} data-testid="tabs-dashboard">
        <TabsList data-testid="tabs-list-dashboard">
          <TabsTrigger value="today" data-testid="tab-today">
            Today
          </TabsTrigger>
          <TabsTrigger value="missed" data-testid="tab-missed">
            What You Missed
          </TabsTrigger>
        </TabsList>

        <TabsContent value="today" data-testid="tab-content-today" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Messages"
              value={totalMessages}
              icon={ChatBubbleLeftRightIcon}
              loading={messagesLoading}
              onClick={() => setActiveDetailModal('messages')}
            />
            <StatCard
              title="AI Analyzed"
              value={aiAnalyzed}
              icon={CpuChipIcon}
              loading={analysesLoading}
              onClick={() => setActiveDetailModal('ai')}
            />
            <StatCard
              title="Active Users"
              value={uniqueUsers}
              icon={UsersIcon}
              loading={messagesLoading}
              onClick={() => setActiveDetailModal('users')}
            />
            <StatCard
              title="Moderation Actions"
              value={moderationActionsCount}
              icon={ShieldCheckIcon}
              loading={moderationActionsLoading}
              onClick={() => setActiveDetailModal('moderation')}
            />
          </div>

                  </TabsContent>

        <TabsContent value="missed" data-testid="tab-content-missed" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Messages"
              value={totalMessages}
              icon={ChatBubbleLeftRightIcon}
              loading={messagesLoading}
              onClick={() => setActiveDetailModal('messages')}
            />
            <StatCard
              title="AI Analyzed"
              value={aiAnalyzed}
              icon={CpuChipIcon}
              loading={analysesLoading}
              onClick={() => setActiveDetailModal('ai')}
            />
            <StatCard
              title="Active Users"
              value={uniqueUsers}
              icon={UsersIcon}
              loading={messagesLoading}
              onClick={() => setActiveDetailModal('users')}
            />
            <StatCard
              title="Moderation Actions"
              value={moderationActionsCount}
              icon={ShieldCheckIcon}
              loading={moderationActionsLoading}
              onClick={() => setActiveDetailModal('moderation')}
            />
          </div>

                  </TabsContent>
      </Tabs>

      <Dialog open={activeDetailModal === 'messages'} onOpenChange={(open) => !open && setActiveDetailModal(null)}>
        <DialogContent className="max-w-2xl" data-testid="modal-messages">
          <DialogHeader>
            <DialogTitle>Recent Messages</DialogTitle>
            <DialogDescription>
              Last 20 messages from {activeTab === 'today' ? 'today' : 'before your stream session'}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[500px]">
            <div className="space-y-3 pr-4">
              {recentMessages.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No messages yet</p>
              ) : (
                recentMessages.map((msg) => (
                  <div 
                    key={msg.id} 
                    className="flex flex-col gap-1 p-3 rounded-md bg-muted/50"
                    data-testid={`message-item-${msg.id}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-sm" data-testid={`message-username-${msg.id}`}>
                        {msg.username}
                      </span>
                      <span className="text-xs text-muted-foreground" data-testid={`message-timestamp-${msg.id}`}>
                        {new Date(msg.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm" data-testid={`message-text-${msg.id}`}>{msg.message}</p>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <Dialog open={activeDetailModal === 'ai'} onOpenChange={(open) => !open && setActiveDetailModal(null)}>
        <DialogContent className="max-w-2xl" data-testid="modal-ai">
          <DialogHeader>
            <DialogTitle>AI Analysis Details</DialogTitle>
            <DialogDescription>
              Sentiment breakdown and analysis statistics for {activeTab === 'today' ? 'today' : 'missed messages'}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[500px]">
            <div className="space-y-6 pr-4">
              <div className="space-y-3">
                <h3 className="font-semibold text-sm">Sentiment Breakdown</h3>
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-md bg-chart-2/10 border border-chart-2/20">
                    <div className="text-2xl font-bold text-chart-2" data-testid="ai-positive-count">
                      {positiveMessages}
                    </div>
                    <div className="text-xs text-muted-foreground">Positive</div>
                  </div>
                  <div className="p-3 rounded-md bg-chart-3/10 border border-chart-3/20">
                    <div className="text-2xl font-bold" data-testid="ai-neutral-count">
                      {currentAnalyses.length - positiveMessages - negativeMessages}
                    </div>
                    <div className="text-xs text-muted-foreground">Neutral</div>
                  </div>
                  <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20">
                    <div className="text-2xl font-bold text-destructive" data-testid="ai-negative-count">
                      {negativeMessages}
                    </div>
                    <div className="text-xs text-muted-foreground">Negative</div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold text-sm">Toxicity Detection</h3>
                <div className="p-3 rounded-md bg-muted/50">
                  <div className="text-2xl font-bold" data-testid="ai-toxic-count">
                    {toxicMessages}
                  </div>
                  <div className="text-xs text-muted-foreground">Messages flagged as potentially toxic</div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold text-sm">Category Distribution</h3>
                <div className="space-y-2">
                  {Object.entries(categoryDistribution).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No category data available</p>
                  ) : (
                    Object.entries(categoryDistribution).map(([category, count]) => (
                      <div key={category} className="flex items-center justify-between p-2 rounded-md bg-muted/50">
                        <span className="text-sm capitalize">{category}</span>
                        <Badge variant="secondary" data-testid={`category-count-${category}`}>{count}</Badge>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <Dialog open={activeDetailModal === 'users'} onOpenChange={(open) => !open && setActiveDetailModal(null)}>
        <DialogContent className="max-w-2xl" data-testid="modal-users">
          <DialogHeader>
            <DialogTitle>Active Users</DialogTitle>
            <DialogDescription>
              Users sorted by message count for {activeTab === 'today' ? 'today' : 'missed period'}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[500px]">
            <div className="space-y-2 pr-4">
              {activeUsers.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No active users yet</p>
              ) : (
                <div className="space-y-2">
                  {activeUsers.map((user, index) => (
                    <div 
                      key={user.username}
                      className="flex items-center justify-between p-3 rounded-md bg-muted/50"
                      data-testid={`user-item-${index}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-sm">
                          {index + 1}
                        </div>
                        <span className="font-medium text-sm" data-testid={`user-name-${index}`}>
                          {user.username}
                        </span>
                      </div>
                      <Badge variant="secondary" data-testid={`user-count-${index}`}>
                        {user.count} {user.count === 1 ? 'message' : 'messages'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <Dialog open={activeDetailModal === 'moderation'} onOpenChange={(open) => !open && setActiveDetailModal(null)}>
        <DialogContent className="max-w-2xl" data-testid="modal-moderation">
          <DialogHeader>
            <DialogTitle>Moderation Actions</DialogTitle>
            <DialogDescription>
              All moderation actions for {activeTab === 'today' ? 'today' : 'missed period'}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[500px]">
            <div className="space-y-3 pr-4">
              {currentModerationActions.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No moderation actions yet</p>
              ) : (
                currentModerationActions.map((action) => (
                  <div 
                    key={action.id}
                    className="p-3 rounded-md bg-muted/50 space-y-2"
                    data-testid={`moderation-item-${action.id}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" data-testid={`moderation-type-${action.id}`}>
                        {action.actionType}
                      </Badge>
                      <span className="text-xs text-muted-foreground" data-testid={`moderation-timestamp-${action.id}`}>
                        {new Date(action.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-sm space-y-1">
                      <div className="flex gap-2">
                        <span className="text-muted-foreground">Target:</span>
                        <span className="font-medium" data-testid={`moderation-target-${action.id}`}>
                          {action.targetUsername}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <span className="text-muted-foreground">Moderator:</span>
                        <span data-testid={`moderation-moderator-${action.id}`}>
                          {action.moderatorUsername}
                        </span>
                      </div>
                      {action.reason && (
                        <div className="flex gap-2">
                          <span className="text-muted-foreground">Reason:</span>
                          <span className="text-xs" data-testid={`moderation-reason-${action.id}`}>
                            {action.reason}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}