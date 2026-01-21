import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

interface TwitchSearchUser {
  id: string;
  login: string;
  display_name: string;
  profile_image_url: string;
  is_live?: boolean;
  viewer_count?: number;
  game_name?: string;
}

type Quality = "low" | "med" | "high";
type DurationType = "force" | "natural";
type SelectionMode = "ran" | "pop" | "last" | "first";
type Period = "all" | "day" | "week" | "month" | "year";
type ExtraMode = "none" | "same" | "last" | "self";
type BorderStyle =
  | "none"
  | "solid"
  | "dotted"
  | "dashed"
  | "double"
  | "groove"
  | "ridge"
  | "inset"
  | "outset";

type Animation = "rand" | "fade" | "slideL" | "slideR" | "slideU" | "slideD" | "zoomIn" | "zoomOut";

interface ShoutoutPlayerSettings {
  // Step 1
  selectedChannel?: TwitchSearchUser | null;
  // Step 2
  quality: Quality;
  volume: number; // 0-1
  duration: number; // seconds
  minDuration: number; // seconds
  durationType: DurationType;
  selectionMode: SelectionMode;
  period: Period;
  extraMode: ExtraMode;
  videoOnly: boolean;
  // Step 3
  showChannelIcon: boolean;
  showGame: boolean;
  showFollowers: boolean;
  showDetails: boolean;
  showTimer: boolean;
  titleMessage: string;
  borderStyle: BorderStyle;
  borderSize: number;
  borderColor: string;
  fontFamily: string;
  fontColor: string;
  outlineColor: string;
  // Step 4
  chatMessage: string;
  enableChatMessage: boolean;
  logMessageStatus: boolean;
  exposeMessageApi: boolean;
  // Step 5
  command: string;
  useSlashShoutout: boolean;
  allowMods: boolean;
  allowSubs: boolean;
  allowVips: boolean;
  autoRaid: boolean;
  autoSub: boolean;
  autoBits: boolean;
  autoHost: boolean;
  autoList: boolean;
  // automation thresholds & delays
  minRaidViewers: number;
  raidDelaySeconds: number;
  minBitsAmount: number;
  bitsDelaySeconds: number;
  minHostViewers: number;
  hostDelaySeconds: number;
  listThreshold: number;
  // StreamDachi MIP visual indicator
  useStreamDachiVipMarker: boolean;
}

const defaultSettings: ShoutoutPlayerSettings = {
  // Step 1
  selectedChannel: null,
  // Step 2
  quality: "high",
  volume: 0.4,
  duration: 60,
  minDuration: 15,
  durationType: "force",
  selectionMode: "ran",
  period: "all",
  extraMode: "same",
  videoOnly: false,
  // Step 3
  showChannelIcon: true,
  showGame: true,
  showFollowers: true,
  showDetails: true,
  showTimer: true,
  titleMessage: "Checkout $streamer and follow!",
  borderStyle: "none",
  borderSize: 3,
  borderColor: "ff0000",
  fontFamily: "Bangers",
  fontColor: "ff0000",
  outlineColor: "000000",
  // Step 4
  chatMessage: "Check out $name ($followers), last seen playing $game. $link",
  enableChatMessage: true,
  logMessageStatus: true,
  exposeMessageApi: true,
  // Step 5
  command: "so",
  useSlashShoutout: true,
  allowMods: true,
  allowSubs: true,
  allowVips: true,
  autoRaid: true,
  autoSub: true,
  autoBits: true,
  autoHost: true,
  autoList: true,
  minRaidViewers: 1,
  raidDelaySeconds: 1,
  minBitsAmount: 150,
  bitsDelaySeconds: 1,
  minHostViewers: 1,
  hostDelaySeconds: 1,
  listThreshold: 1,
  useStreamDachiVipMarker: true,
};

function buildShoutoutUrl(settings: ShoutoutPlayerSettings): string {
  if (typeof window === "undefined") return "";

  const origin = window.location.origin;
  const baseUrl = `${origin}/shoutout/shoutout.php`;

  const params = new URLSearchParams();

  // Step 2
  params.set("channelquality", settings.quality);
  params.set("vol", settings.volume.toString());
  params.set("dur", settings.duration.toString());
  params.set("mdur", settings.minDuration.toString());
  params.set("durtype", settings.durationType);
  params.set("ranmode", settings.selectionMode);
  params.set("peroid", settings.period);
  params.set("extra", settings.extraMode);
  params.set("vide", String(settings.videoOnly));

  // Step 3
  params.set("chanicon", String(settings.showChannelIcon));
  params.set("game", String(settings.showGame));
  params.set("showfollow", String(settings.showFollowers));
  params.set("showdetail", String(settings.showDetails));
  params.set("timer", String(settings.showTimer));
  params.set("title", settings.titleMessage);
  params.set("bstyle", settings.borderStyle);
  params.set("bsize", settings.borderSize.toString());
  params.set("bcolor", settings.borderColor);
  params.set("font", settings.fontFamily);
  params.set("fcolor", settings.fontColor);
  params.set("ocolor", settings.outlineColor);
  params.set("ai", "fade");
  params.set("ae", "rand");

  // Step 4
  params.set("botmess", settings.chatMessage);
  params.set("messo", String(settings.enableChatMessage));
  params.set("messtat", String(settings.logMessageStatus));
  params.set("messapi", String(settings.exposeMessageApi));

  // Step 5
  params.set("com", settings.command);
  params.set("sl", String(settings.useSlashShoutout));
  params.set("pmod", String(settings.allowMods));
  params.set("psub", String(settings.allowSubs));
  params.set("pvip", String(settings.allowVips));
  params.set("araid", String(settings.autoRaid));
  params.set("asub", String(settings.autoSub));
  params.set("abit", String(settings.autoBits));
  params.set("ahost", String(settings.autoHost));
  params.set("alist", String(settings.autoList));
  params.set("rid1rid2rv", settings.minRaidViewers.toString());
  params.set("rd", settings.raidDelaySeconds.toString());
  params.set("ba", settings.minBitsAmount.toString());
  params.set("bd", settings.bitsDelaySeconds.toString());
  params.set("hv", settings.minHostViewers.toString());
  params.set("vd", settings.hostDelaySeconds.toString());
  params.set("cl", settings.listThreshold.toString());
  params.set("custcoms", "[]");

  return `${baseUrl}?${params.toString()}`;
}

export default function ToolsShoutoutPlayer() {
  const [settings, setSettings] = useState<ShoutoutPlayerSettings>(defaultSettings);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useToast();

  const { data: suggestions = [], isLoading: isSearching } = useQuery<TwitchSearchUser[]>({
    queryKey: [`/api/twitch/search-users?query=${searchQuery}`],
    enabled: searchQuery.length > 1,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      if (settings.selectedChannel) {
        setSearchQuery(settings.selectedChannel.display_name);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [settings.selectedChannel]);

  // Random live channel for preview when no channel is selected in Step 1
  const { data: randomPreviewChannel } = useQuery<TwitchSearchUser>({
    queryKey: ["/api/twitch/random-live-channel"],
    enabled: !settings.selectedChannel,
  });

  const previewChannelLogin = settings.selectedChannel?.login ?? randomPreviewChannel?.login ?? null;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const url = useMemo(() => buildShoutoutUrl(settings), [settings]);
  const hasWindow = typeof window !== "undefined";

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast({
        title: "Shoutout URL copied",
        description: "Paste this into an OBS browser source or your tools.",
      });
    } catch {
      toast({
        title: "Copy failed",
        description: "Could not copy the URL to clipboard.",
        variant: "destructive",
      });
    }
  };

  
  const handleTestShoutout = () => {
    if (!hasWindow || !url) return;

    try {
      const testUrl = new URL(url, window.location.origin);

      // If a channel is selected in Step 1, use it as the test user
      if (settings.selectedChannel?.login) {
        testUrl.searchParams.set("testUser", settings.selectedChannel.login);
      }

      window.open(testUrl.toString(), "_blank", "noopener,noreferrer");
    } catch {
      // Fallback: just open the raw URL if construction fails
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };


  return (
    <div className="p-4 md:p-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Step 1 — Optional Channel Selection</CardTitle>
          <CardDescription>
            Select a friend&apos;s Twitch channel to use for previews and tests. If left empty, a random live channel
            will be used for preview only.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2" ref={dropdownRef}>
            <Label htmlFor="channelSearch">Search Twitch user</Label>
            <div className="relative">
              <Input
                id="channelSearch"
                ref={inputRef}
                placeholder="Type a Twitch username..."
                value={settings.selectedChannel?.display_name ?? ""}
                onChange={(e) => {
                  const value = e.target.value;
                  setSettings((prev) => ({ ...prev, selectedChannel: null }));
                  setSearchQuery(value);
                  setShowSuggestions(value.length > 1);
                }}
                autoComplete="off"
              />
              {showSuggestions && (suggestions.length > 0 || isSearching) && (
                <div className="absolute z-20 mt-1 w-full rounded-md border bg-background shadow-lg max-h-64 overflow-y-auto">
                  {isSearching && (
                    <div className="px-3 py-2 text-xs text-muted-foreground">Searching Twitch...</div>
                  )}
                  {suggestions.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      className="flex w-full items-center gap-2 px-3 py-2 hover:bg-accent text-left"
                      onClick={() => {
                        setSettings((prev) => ({ ...prev, selectedChannel: user }));
                        setShowSuggestions(false);
                      }}
                    >
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">{user.display_name}</span>
                        <span className="text-xs text-muted-foreground">@{user.login}</span>
                      </div>
                      {user.is_live && (
                        <Badge variant="outline" className="ml-auto">
                          LIVE {user.viewer_count ? `• ${user.viewer_count} viewers` : ""}
                        </Badge>
                      )}
                    </button>
                  ))}
                  {!isSearching && suggestions.length === 0 && (
                    <div className="px-3 py-2 text-xs text-muted-foreground">No users found.</div>
                  )}
                </div>
              )}
            </div>
            {settings.selectedChannel && (
              <p className="text-xs text-muted-foreground">
                Selected: <span className="font-medium">{settings.selectedChannel.display_name}</span>
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Step 2 — Clip Settings</CardTitle>
          <CardDescription>Configure quality, duration, filters and selection mode for shoutout clips.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Quality</Label>
              <Select
                value={settings.quality}
                onValueChange={(value) =>
                  setSettings((prev) => ({ ...prev, quality: value as Quality }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low (360p)</SelectItem>
                  <SelectItem value="med">Medium (720p)</SelectItem>
                  <SelectItem value="high">High (1080p)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Volume ({Math.round(settings.volume * 100)}%)</Label>
              <Slider
                value={[settings.volume * 100]}
                max={100}
                step={1}
                onValueChange={([value]) =>
                  setSettings((prev) => ({ ...prev, volume: value / 100 }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label>Playback Duration (seconds)</Label>
              <Slider
                value={[settings.duration]}
                min={5}
                max={60}
                step={5}
                onValueChange={([value]) =>
                  setSettings((prev) => ({ ...prev, duration: value }))
                }
              />
              <p className="text-xs text-muted-foreground">
                How long the shoutout clip plays (up to a full minute).
              </p>
            </div>

            <div className="space-y-2">
              <Label>Minimum Clip Length (seconds)</Label>
              <Slider
                value={[settings.minDuration]}
                min={0}
                max={60}
                step={5}
                onValueChange={([value]) =>
                  setSettings((prev) => ({ ...prev, minDuration: value }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Clips shorter than this will be filtered out.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Duration Mode</Label>
              <Select
                value={settings.durationType}
                onValueChange={(value) =>
                  setSettings((prev) => ({ ...prev, durationType: value as DurationType }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="force">Force exact duration</SelectItem>
                  <SelectItem value="natural">Natural clip length</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Selection Mode</Label>
              <Select
                value={settings.selectionMode}
                onValueChange={(value) =>
                  setSettings((prev) => ({ ...prev, selectionMode: value as SelectionMode }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ran">Random clip</SelectItem>
                  <SelectItem value="pop">Most popular</SelectItem>
                  <SelectItem value="last">Latest</SelectItem>
                  <SelectItem value="first">First clip</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Time Frame</Label>
              <Select
                value={settings.period}
                onValueChange={(value) =>
                  setSettings((prev) => ({ ...prev, period: value as Period }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All time</SelectItem>
                  <SelectItem value="day">Last 24 hours</SelectItem>
                  <SelectItem value="week">Last week</SelectItem>
                  <SelectItem value="month">Last month</SelectItem>
                  <SelectItem value="year">Last year</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Extra Filters</Label>
              <Select
                value={settings.extraMode}
                onValueChange={(value) =>
                  setSettings((prev) => ({ ...prev, extraMode: value as ExtraMode }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="same">Same game you&apos;re playing</SelectItem>
                  <SelectItem value="last">Their last game</SelectItem>
                  <SelectItem value="self">Clips you created</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={settings.videoOnly}
                onCheckedChange={(checked) =>
                  setSettings((prev) => ({ ...prev, videoOnly: checked }))
                }
              />
              <div className="space-y-0.5">
                <Label className="text-sm">Video-only mode</Label>
                <p className="text-xs text-muted-foreground">
                  Hide overlay UI and only show the video.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Step 3 — Style Settings</CardTitle>
          <CardDescription>
            Customize overlay layout, title, border, fonts, and animations. Right-hand preview will use the selected
            channel or a random live channel if none is selected.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-6 md:grid-cols-[2fr,3fr]">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>On-screen elements</Label>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={settings.showChannelIcon}
                      onCheckedChange={(checked) =>
                        setSettings((prev) => ({ ...prev, showChannelIcon: checked }))
                      }
                    />
                    <span className="text-sm">Channel logo (top left)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={settings.showGame}
                      onCheckedChange={(checked) =>
                        setSettings((prev) => ({ ...prev, showGame: checked }))
                      }
                    />
                    <span className="text-sm">Game (bottom right)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={settings.showFollowers}
                      onCheckedChange={(checked) =>
                        setSettings((prev) => ({ ...prev, showFollowers: checked }))
                      }
                    />
                    <span className="text-sm">Followers below logo</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={settings.showDetails}
                      onCheckedChange={(checked) =>
                        setSettings((prev) => ({ ...prev, showDetails: checked }))
                      }
                    />
                    <span className="text-sm">Clip name &amp; author</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={settings.showTimer}
                      onCheckedChange={(checked) =>
                        setSettings((prev) => ({ ...prev, showTimer: checked }))
                      }
                    />
                    <span className="text-sm">Timer (time left on shoutout)</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="titleMessage">Title message (above shoutout)</Label>
                <Input
                  id="titleMessage"
                  value={settings.titleMessage}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, titleMessage: e.target.value }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Change the message. <code>$stream</code> is replaced with the streamer name.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Border style</Label>
                <Select
                  value={settings.borderStyle}
                  onValueChange={(value) =>
                    setSettings((prev) => ({ ...prev, borderStyle: value as BorderStyle }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="solid">Solid</SelectItem>
                    <SelectItem value="dotted">Dotted</SelectItem>
                    <SelectItem value="dashed">Dashed</SelectItem>
                    <SelectItem value="double">Double</SelectItem>
                    <SelectItem value="groove">Groove</SelectItem>
                    <SelectItem value="ridge">Ridge</SelectItem>
                    <SelectItem value="inset">Inset</SelectItem>
                    <SelectItem value="outset">Outset</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Border size</Label>
                <Slider
                  value={[settings.borderSize]}
                  min={0}
                  max={10}
                  step={1}
                  onValueChange={([value]) =>
                    setSettings((prev) => ({ ...prev, borderSize: value }))
                  }
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-2">
                  <Label>Border color</Label>
                  <Input
                    value={settings.borderColor}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, borderColor: e.target.value.replace("#", "") }))
                    }
                    placeholder="ff0000"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Font color</Label>
                  <Input
                    value={settings.fontColor}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, fontColor: e.target.value.replace("#", "") }))
                    }
                    placeholder="ff0000"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Outline color</Label>
                  <Input
                    value={settings.outlineColor}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, outlineColor: e.target.value.replace("#", "") }))
                    }
                    placeholder="000000"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Font family</Label>
                <Input
                  value={settings.fontFamily}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, fontFamily: e.target.value }))
                  }
                  placeholder="Bangers"
                />
                <p className="text-xs text-muted-foreground">
                  Use any supported font or upload a custom one in your overlay environment.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Animations</Label>
                <p className="text-xs text-muted-foreground mb-1">
                  Configure how the player appears (entrance) and disappears (exit).
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <span className="text-xs font-medium">Entrance</span>
                    <Badge variant="outline">fade</Badge>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs font-medium">Exit</span>
                    <Badge variant="outline">rand</Badge>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  These map to <code>ai</code> (entrance) and <code>ae</code> (exit) parameters. You can extend the UI
                  later to expose all animation types (slide, zoom, random, etc.).
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-sm">Preview</Label>
              <div className="aspect-video w-full rounded-md border bg-muted overflow-hidden">
                {previewChannelLogin ? (
                  <iframe
                    title="Shoutout preview"
                    src={`https://player.twitch.tv/?channel=${previewChannelLogin}&parent=localhost&muted=true&autoplay=true`}
                    allow="autoplay; fullscreen"
                    className="w-full h-full border-0"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <p className="text-xs text-muted-foreground text-center px-4">
                      Loading preview…
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Step 4 — Chat Message Settings</CardTitle>
          <CardDescription>
            Customize the message that will be sent into Twitch chat whenever a shoutout is triggered.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="chatMessage">Chat message template</Label>
            <Textarea
              id="chatMessage"
              rows={3}
              value={settings.chatMessage}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, chatMessage: e.target.value }))
              }
            />
            <p className="text-xs text-muted-foreground">
              Supported placeholders: <code>$name</code>, <code>$followers</code>, <code>$game</code>,{" "}
              <code>$link</code>. Example:{" "}
              <code>Check out $name ($followers), last seen playing $game. $link</code>
            </p>
          </div>

          <div className="flex flex-wrap gap-4">
            <div className="flex items-center gap-2">
              <Switch
                checked={settings.enableChatMessage}
                onCheckedChange={(checked) =>
                  setSettings((prev) => ({ ...prev, enableChatMessage: checked }))
                }
              />
              <span className="text-sm">Send message to chat</span>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={settings.logMessageStatus}
                onCheckedChange={(checked) =>
                  setSettings((prev) => ({ ...prev, logMessageStatus: checked }))
                }
              />
              <span className="text-sm">Log message status</span>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={settings.exposeMessageApi}
                onCheckedChange={(checked) =>
                  setSettings((prev) => ({ ...prev, exposeMessageApi: checked }))
                }
              />
              <span className="text-sm">Expose via API</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Step 5 — Trigger &amp; Automation Settings</CardTitle>
          <CardDescription>
            Decide how shoutouts are triggered, who can trigger them, and which events fire automatic shoutouts.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="command">Command</Label>
              <Input
                id="command"
                value={settings.command}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, command: e.target.value }))
                }
              />
              <p className="text-xs text-muted-foreground">
                This is the base command (e.g. <code>so</code>) used by your bot (e.g. <code>!so</code>).
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={settings.useSlashShoutout}
                onCheckedChange={(checked) =>
                  setSettings((prev) => ({ ...prev, useSlashShoutout: checked }))
                }
              />
              <div className="space-y-0.5">
                <Label className="text-sm">Use Twitch /shoutout command</Label>
                <p className="text-xs text-muted-foreground">
                  Also respond when Twitch&apos;s built-in <code>/shoutout</code> is used.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Who can trigger shoutouts?</Label>
            <div className="flex flex-wrap gap-4">
              <div className="flex items-center gap-2">
                <Switch
                  checked={settings.allowMods}
                  onCheckedChange={(checked) =>
                    setSettings((prev) => ({ ...prev, allowMods: checked }))
                  }
                />
                <span className="text-sm">Moderators</span>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={settings.allowSubs}
                  onCheckedChange={(checked) =>
                    setSettings((prev) => ({ ...prev, allowSubs: checked }))
                  }
                />
                <span className="text-sm">Subscribers</span>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={settings.allowVips}
                  onCheckedChange={(checked) =>
                    setSettings((prev) => ({ ...prev, allowVips: checked }))
                  }
                />
                <span className="text-sm">MIPs</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              By default, only moderators are enabled.
            </p>
          </div>

          <div className="space-y-4">
            <Label>Automation Events</Label>
            <p className="text-xs text-muted-foreground">
              Enable automatic shoutouts for different Twitch events and configure thresholds and delays.
            </p>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Switch
                  checked={settings.autoRaid}
                  onCheckedChange={(checked) =>
                    setSettings((prev) => ({ ...prev, autoRaid: checked }))
                  }
                />
                <span className="text-sm">On raid</span>
              </div>
              <div className="grid grid-cols-2 gap-3 pl-6">
                <div className="space-y-1">
                  <Label className="text-xs">Minimum viewers</Label>
                  <Input
                    type="number"
                    min={1}
                    value={settings.minRaidViewers}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        minRaidViewers: Number(e.target.value) || 1,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Delay (seconds)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={settings.raidDelaySeconds}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        raidDelaySeconds: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Switch
                  checked={settings.autoBits}
                  onCheckedChange={(checked) =>
                    setSettings((prev) => ({ ...prev, autoBits: checked }))
                  }
                />
                <span className="text-sm">On bits</span>
              </div>
              <div className="grid grid-cols-2 gap-3 pl-6">
                <div className="space-y-1">
                  <Label className="text-xs">Minimum bits</Label>
                  <Input
                    type="number"
                    min={0}
                    value={settings.minBitsAmount}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        minBitsAmount: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Delay (seconds)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={settings.bitsDelaySeconds}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        bitsDelaySeconds: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Switch
                  checked={settings.autoHost}
                  onCheckedChange={(checked) =>
                    setSettings((prev) => ({ ...prev, autoHost: checked }))
                  }
                />
                <span className="text-sm">On host</span>
              </div>
              <div className="grid grid-cols-2 gap-3 pl-6">
                <div className="space-y-1">
                  <Label className="text-xs">Minimum viewers</Label>
                  <Input
                    type="number"
                    min={1}
                    value={settings.minHostViewers}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        minHostViewers: Number(e.target.value) || 1,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Delay (seconds)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={settings.hostDelaySeconds}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        hostDelaySeconds: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Switch
                  checked={settings.autoList}
                  onCheckedChange={(checked) =>
                    setSettings((prev) => ({ ...prev, autoList: checked }))
                  }
                />
                <span className="text-sm">On list / special event</span>
              </div>
              <div className="grid grid-cols-2 gap-3 pl-6">
                <div className="space-y-1">
                  <Label className="text-xs">Threshold</Label>
                  <Input
                    type="number"
                    min={0}
                    value={settings.listThreshold}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        listThreshold: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={settings.useStreamDachiVipMarker}
                onCheckedChange={(checked) =>
                  setSettings((prev) => ({ ...prev, useStreamDachiVipMarker: checked }))
                }
              />
              <div className="space-y-0.5">
                <Label className="text-sm">Use StreamDachi MIP marker</Label>
                <p className="text-xs text-muted-foreground">
                  When enabled, special MIPs from StreamDachi can be marked with a symbol (e.g. a star) at the
                  beginning of their shoutout message.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Step 6 — Generate URL &amp; Test</CardTitle>
          <CardDescription>
            Build a local URL from all previous steps that you can paste into OBS as a browser source, and send a test
            shoutout to verify everything works.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Generated URL (local)</Label>
            <div className="flex flex-col md:flex-row gap-2">
              <Input readOnly value={url} className="font-mono text-xs" />
              <div className="flex gap-2">
                <Button type="button" onClick={handleCopyUrl} className="whitespace-nowrap">
                  Copy URL
                </Button>
                <Button type="button" variant="outline" onClick={handleTestShoutout} className="whitespace-nowrap">
                  Test Shoutout
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              This URL uses your current settings and points to your local environment. Add it to OBS as a browser
              source to use the shoutout player in your stream layout.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
