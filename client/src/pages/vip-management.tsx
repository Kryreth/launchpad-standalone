import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Shield, Trash2, Plus, Clock, Loader2, Eye, Copy, CheckCircle, Video } from "lucide-react";
import type { UserProfile } from "@shared/schema";

interface TwitchSearchUser {
  id: string;
  login: string;
  display_name: string;
  profile_image_url: string;
}

export default function MIPManagement() {
  const { toast } = useToast();
  const [newUsername, setNewUsername] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [browserSourceUrl, setBrowserSourceUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [vipSearch, setVipSearch] = useState("");
  const [selectedVip, setSelectedVip] = useState<EnhancedMIP | null>(null);

  const randomClipSourceUrl =
    browserSourceUrl && browserSourceUrl.includes("/browser-source/")
      ? browserSourceUrl.replace("/browser-source/", "/browser-source/random-clip/")
      : "";
  const [testShoutoutUser, setTestShoutoutUser] = useState<UserProfile | null>(null);
  const [testClip, setTestClip] = useState<{ url: string; title: string } | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  interface EnhancedMIP extends UserProfile {
    profileImageUrl?: string | null;
    followerCount?: number;
    isLive?: boolean;
    viewerCount?: number;
    game?: string;
  }

  const { data: vips = [], isLoading } = useQuery<EnhancedMIP[]>({
    queryKey: ["/api/users/vips/enhanced"],
    refetchInterval: 60000, // Refresh every minute to update live status
  });

  const filteredVips = vips.filter((vip) =>
    vip.username.toLowerCase().includes(vipSearch.toLowerCase())
  );

  const { data: settings } = useQuery({
    queryKey: ["/api/settings"],
  });

  const { data: suggestions = [], isLoading: isSearching } = useQuery<TwitchSearchUser[]>({
    queryKey: [`/api/twitch/search-users?query=${searchQuery}`],
    enabled: searchQuery.length > 1,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(newUsername);
      if (newUsername.length > 1) {
        setShowSuggestions(true);
      } else {
        setShowSuggestions(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [newUsername]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleVipMutation = useMutation({
    mutationFn: async ({ userId, isVip }: { userId: string; isVip: boolean }) => {
      return await apiRequest("PATCH", `/api/users/${userId}/vip`, { isVip });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users/vips/enhanced"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users/vips"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "MIP Status Updated",
        description: "User MIP status has been changed successfully.",
      });
    },
  });

  const addVipMutation = useMutation({
    mutationFn: async (username: string) => {
      const response = await fetch("/api/users");
      const users: UserProfile[] = await response.json();
      const existingUser = users.find(u => u.username.toLowerCase() === username.toLowerCase());
      
      if (existingUser) {
        const res = await apiRequest("PATCH", `/api/users/${existingUser.userId}/vip`, { isVip: true });
        return await res.json();
      } else {
        const userRes = await apiRequest("POST", "/api/users", {
          userId: `manual_${username}_${Date.now()}`,
          username,
          isVip: true,
          isMod: false,
          isSubscriber: false,
          wasAnonymous: false,
        });
        const newUser: UserProfile = await userRes.json();
        const vipRes = await apiRequest("PATCH", `/api/users/${newUser.userId}/vip`, { isVip: true });
        return await vipRes.json();
      }
    },
    onSuccess: () => {
      setNewUsername("");
      queryClient.invalidateQueries({ queryKey: ["/api/users/vips/enhanced"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users/vips"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "MIP Added",
        description: "User has been added to MIP list.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to add MIP user.",
        variant: "destructive",
      });
    },
  });

  const handleSelectUser = (username: string) => {
    setShowSuggestions(false);
    setNewUsername("");
    addVipMutation.mutate(username);
  };

  const handleAddVip = () => {
    if (newUsername.trim()) {
      addVipMutation.mutate(newUsername.trim());
      setShowSuggestions(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (suggestions.length > 0 && showSuggestions) {
        handleSelectUser(suggestions[0].login);
      } else if (newUsername.trim()) {
        handleAddVip();
      }
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
    } else if (e.key === "ArrowDown" && suggestions.length > 0) {
      e.preventDefault();
      setShowSuggestions(true);
    }
  };

  const handleRemoveVip = (userId: string) => {
    toggleVipMutation.mutate({ userId, isVip: false });
  };

  const getTimeSinceShoutout = (shoutoutDate: string | null) => {
    if (!shoutoutDate) return "Never";
    
    const now = new Date().getTime();
    const lastShoutout = new Date(shoutoutDate).getTime();
    const diffMs = now - lastShoutout;
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffDays > 0) return `${diffDays}d ago`;
    if (diffHours > 0) return `${diffHours}h ago`;
    return "Recently";
  };

  const getCooldownStatus = (shoutoutDate: string | null, cooldownHours: number) => {
    if (!shoutoutDate) return "Ready";
    
    const now = new Date().getTime();
    const lastShoutout = new Date(shoutoutDate).getTime();
    const cooldownMs = cooldownHours * 60 * 60 * 1000;
    const timeLeft = cooldownMs - (now - lastShoutout);
    
    if (timeLeft <= 0) return "Ready";
    
    const hoursLeft = Math.ceil(timeLeft / (1000 * 60 * 60));
    return `${hoursLeft}h cooldown`;
  };

  const settingsArray = Array.isArray(settings) ? settings : [];
  const autoShoutoutsEnabled = settingsArray[0]?.autoShoutoutsEnabled;
  const cooldownHours = settingsArray[0]?.dachipoolShoutoutCooldownHours || 24;
  const browserSourceEnabled = settingsArray[0]?.browserSourceEnabled || false;
  const browserSourceToken = settingsArray[0]?.browserSourceToken;

  const generateBrowserSourceMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/browser-source/generate", {});
      return await response.json();
    },
    onSuccess: (data: { url: string }) => {
      setBrowserSourceUrl(data.url);
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: "Browser Source URL Generated",
        description: "Copy the URL and add it as a Browser Source in OBS.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to generate browser source URL.",
        variant: "destructive",
      });
    },
  });

  const toggleBrowserSourceMutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      return await apiRequest("POST", "/api/browser-source/toggle", { enabled });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: browserSourceEnabled ? "Browser Source Disabled" : "Browser Source Enabled",
        description: browserSourceEnabled 
          ? "Shoutouts will no longer appear in OBS." 
          : "Shoutouts will now appear in OBS when the browser source is active.",
      });
    },
  });

  const testShoutoutMutation = useMutation({
    mutationFn: async (username: string) => {
      const response = await apiRequest("GET", `/api/twitch/user-clip?username=${username}`, undefined);
      return await response.json();
    },
    onSuccess: (data: { clip: { url: string; title: string } | null }) => {
      if (data.clip) {
        setTestClip(data.clip);
      } else {
        toast({
          title: "No Clips Found",
          description: `${testShoutoutUser?.username} doesn't have any public clips yet.`,
          variant: "destructive",
        });
        setTestShoutoutUser(null);
      }
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to fetch test clip.",
        variant: "destructive",
      });
      setTestShoutoutUser(null);
    },
  });

  const handleTestShoutout = (vip: UserProfile) => {
    setTestShoutoutUser(vip);
    setTestClip(null);
    testShoutoutMutation.mutate(vip.username);
  };

  const copyToClipboard = () => {
    if (browserSourceUrl) {
      navigator.clipboard.writeText(browserSourceUrl);
      setCopied(true);
      toast({
        title: "URL Copied!",
        description: "Browser source URL copied to clipboard.",
      });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const updateCooldownMutation = useMutation({
    mutationFn: async (hours: number) => {
      const settingId = settingsArray[0]?.id;
      if (!settingId) {
        throw new Error("Settings not found");
      }
      return await apiRequest("PATCH", `/api/settings/${settingId}`, {
        dachipoolShoutoutCooldownHours: hours,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: "Cooldown Updated",
        description: "Shoutout cooldown has been changed successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update cooldown settings.",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (browserSourceToken) {
      const domain = window.location.host;
      const protocol = window.location.protocol;
      setBrowserSourceUrl(`${protocol}//${domain}/browser-source/${browserSourceToken}`);
    }
  }, [browserSourceToken]);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2" data-testid="text-page-title">MIP Shout-Out Management</h1>
        <p className="text-muted-foreground" data-testid="text-page-description">
          Manage MIP users who receive automatic shoutouts when they interact in chat.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Add New MIP</CardTitle>
          <CardDescription>
            Add a Twitch username to the MIP shoutout list
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <div className="flex-1 relative" ref={dropdownRef}>
              <div className="relative">
                <Input
                  ref={inputRef}
                  placeholder="Search Twitch users..."
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  onFocus={() => {
                    if (newUsername.length > 1) {
                      setShowSuggestions(true);
                    }
                  }}
                  onKeyDown={handleKeyDown}
                  data-testid="input-vip-username"
                />
                {isSearching && newUsername.length > 1 && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                )}
              </div>

              {showSuggestions && newUsername.length > 1 && (
                <div className="absolute z-50 w-full mt-1 bg-popover border rounded-md shadow-md max-h-[300px] overflow-auto">
                  {suggestions.length === 0 && !isSearching ? (
                    <div className="p-3 text-sm text-muted-foreground text-center">
                      No Twitch users found
                    </div>
                  ) : (
                    <div className="p-1">
                      <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                        Twitch Users
                      </div>
                      {suggestions.map((user) => (
                        <button
                          key={user.id}
                          onClick={() => handleSelectUser(user.login)}
                          className="w-full flex items-center gap-3 px-2 py-2 rounded-sm hover-elevate active-elevate-2 text-left"
                          data-testid={`suggestion-${user.login}`}
                        >
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={user.profile_image_url} alt={user.login} />
                            <AvatarFallback>
                              {user.login.substring(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{user.login}</p>
                            {user.display_name !== user.login && (
                              <p className="text-xs text-muted-foreground truncate">
                                {user.display_name}
                              </p>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <Button 
              onClick={handleAddVip}
              disabled={!newUsername.trim() || addVipMutation.isPending}
              data-testid="button-add-vip"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add MIP
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Shoutout Settings</CardTitle>
          <CardDescription>
            Configure the cooldown period between automatic shoutouts for the same MIP
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <Label htmlFor="cooldown-select">Cooldown Duration</Label>
                <p className="text-xs text-muted-foreground mt-1">
                  Minimum time between shoutouts for the same MIP
                </p>
              </div>
              <Select
                value={cooldownHours.toString()}
                onValueChange={(value) => updateCooldownMutation.mutate(parseInt(value))}
                disabled={updateCooldownMutation.isPending}
              >
                <SelectTrigger className="w-[180px]" id="cooldown-select" data-testid="select-cooldown">
                  <SelectValue placeholder="Select cooldown" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 hour</SelectItem>
                  <SelectItem value="2">2 hours</SelectItem>
                  <SelectItem value="4">4 hours</SelectItem>
                  <SelectItem value="12">12 hours</SelectItem>
                  <SelectItem value="24">24 hours</SelectItem>
                  <SelectItem value="48">48 hours (2 days)</SelectItem>
                  <SelectItem value="72">72 hours (3 days)</SelectItem>
                  <SelectItem value="168">1 week</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>MIP Users ({filteredVips.length})</span>
            <Badge variant={autoShoutoutsEnabled ? "default" : "secondary"} data-testid="badge-shoutouts-status">
              {autoShoutoutsEnabled ? "Auto Shoutouts Active" : "Auto Shoutouts Disabled"}
            </Badge>
          </CardTitle>
          <CardDescription>
            {autoShoutoutsEnabled 
              ? `Shoutouts will be sent automatically with a ${cooldownHours}h cooldown`
              : "Enable auto shoutouts in Settings to activate automatic greetings"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex justify-end mb-4">
            <Input
              placeholder="Search MIP users..."
              value={vipSearch}
              onChange={(e) => setVipSearch(e.target.value)}
              className="max-w-xs"
            />
          </div>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading MIPs...</div>
          ) : vips.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground" data-testid="text-no-vips">
              No MIP users yet. Add your first MIP above!
            </div>
          ) : filteredVips.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground" data-testid="text-no-vips-search">
              No MIP users match your search.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredVips.map((vip) => (
                <div
                  key={vip.id}
                  className="flex items-center justify-between p-4 rounded-lg border bg-card hover-elevate"
                  data-testid={`card-vip-${vip.userId}`}
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <Avatar className="h-12 w-12 border-2 border-primary">
                      {vip.profileImageUrl ? (
                        <AvatarImage src={vip.profileImageUrl} alt={vip.username} />
                      ) : null}
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {vip.username.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-medium text-base" data-testid={`text-vip-username-${vip.userId}`}>
                          {vip.username}
                        </p>
                        {vip.isLive && (
                          <Badge variant="destructive" className="gap-1 animate-pulse">
                            <div className="h-2 w-2 rounded-full bg-white" />
                            LIVE
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                        {vip.followerCount !== undefined && (
                          <span className="flex items-center gap-1">
                            <span className="font-medium">{vip.followerCount.toLocaleString()}</span> followers
                          </span>
                        )}
                        {vip.isLive && vip.viewerCount !== undefined && (
                          <span className="flex items-center gap-1">
                            <span className="font-medium text-destructive">{vip.viewerCount.toLocaleString()}</span> watching
                          </span>
                        )}
                        {vip.isLive && vip.game && (
                          <span className="truncate">Playing {vip.game}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                        <Clock className="h-3 w-3" />
                        <span data-testid={`text-vip-last-shoutout-${vip.userId}`}>
                          Last shoutout: {getTimeSinceShoutout(vip.shoutoutLastGiven ? new Date(vip.shoutoutLastGiven).toISOString() : null)}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Badge variant="outline" data-testid={`badge-vip-cooldown-${vip.userId}`}>
                      {getCooldownStatus(vip.shoutoutLastGiven ? new Date(vip.shoutoutLastGiven).toISOString() : null, cooldownHours)}
                    </Badge>
                    {vip.isMod && <Badge variant="secondary">Mod</Badge>}
                    {vip.isSubscriber && <Badge variant="secondary">Sub</Badge>}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => { e.stopPropagation(); handleTestShoutout(vip); }}
                      disabled={testShoutoutMutation.isPending}
                      data-testid={`button-test-shoutout-${vip.userId}`}
                    >
                      <Video className="h-4 w-4 mr-1" />
                      Test
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={(e) => { e.stopPropagation(); handleRemoveVip(vip.userId); }}
                      disabled={toggleVipMutation.isPending}
                      data-testid={`button-remove-vip-${vip.userId}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Browser Source for OBS */}
      <Card data-testid="card-browser-source">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-primary" />
            MIP Shoutout Browser Source
          </CardTitle>
          <CardDescription>
            Generate a URL for displaying MIP shoutouts in OBS or streaming software
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 rounded-lg bg-muted">
            <div className="flex-1">
              <p className="font-medium text-foreground mb-1">Browser Source Status</p>
              <p className="text-sm text-muted-foreground">
                {browserSourceEnabled 
                  ? "Browser source is active and will display shoutouts in real-time" 
                  : "Browser source is disabled"}
              </p>
            </div>
            <Button
              variant={browserSourceEnabled ? "secondary" : "default"}
              onClick={() => toggleBrowserSourceMutation.mutate(!browserSourceEnabled)}
              disabled={toggleBrowserSourceMutation.isPending}
              data-testid="button-toggle-browser-source"
            >
              {browserSourceEnabled ? "Disable" : "Enable"}
            </Button>
          </div>

          {browserSourceEnabled && (
            <>
              {!browserSourceToken ? (
                <div className="text-center py-4">
                  <Button
                    onClick={() => generateBrowserSourceMutation.mutate()}
                    disabled={generateBrowserSourceMutation.isPending}
                    data-testid="button-generate-url"
                  >
                    {generateBrowserSourceMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Plus className="h-4 w-4 mr-2" />
                    )}
                    Generate Browser Source URL
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="vip-browser-source-url" className="text-sm font-medium text-foreground mb-2 block">
                      Browser Source URL
                    </label>
                    <div className="flex gap-2">
                      <Input
                        id="vip-browser-source-url"
                        value={browserSourceUrl}
                        readOnly
                        className="font-mono text-sm"
                        data-testid="input-browser-source-url"
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={copyToClipboard}
                        data-testid="button-copy-url"
                      >
                        {copied ? (
                          <CheckCircle className="h-4 w-4 text-green-500" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>


                  {randomClipSourceUrl && (
                    <div>
                      <label
                        htmlFor="vip-random-clip-source-url"
                        className="text-sm font-medium text-foreground mb-2 block mt-4"
                      >
                        Random MIP Clip Browser Source URL
                      </label>
                      <div className="flex gap-2">
                        <Input
                          id="vip-random-clip-source-url"
                          value={randomClipSourceUrl}
                          readOnly
                          className="font-mono text-sm"
                        />
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => {
                            if (randomClipSourceUrl) {
                              navigator.clipboard.writeText(randomClipSourceUrl);
                              setCopied(true);
                              setTimeout(() => setCopied(false), 2000);
                            }
                          }}
                        >
                          {copied ? (
                            <CheckCircle className="h-4 w-4 text-green-500" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Use this as a Browser Source in OBS to display a MIP&apos;s latest clip whenever a shoutout is triggered.
                      </p>
                    </div>
                  )}
                  <div className="p-4 rounded-lg bg-muted space-y-2">
                    <p className="font-medium text-sm text-foreground">How to use in OBS:</p>
                    <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                      <li>In OBS, add a new "Browser" source</li>
                      <li>Paste the URL above into the URL field</li>
                      <li>Set width to 1920 and height to 1080</li>
                      <li>MIP shoutouts will appear automatically when enabled!</li>
                    </ol>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Test Shoutout Clip Modal */}
      <Dialog open={!!testShoutoutUser} onOpenChange={() => {
        setTestShoutoutUser(null);
        setTestClip(null);
      }}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Test Shoutout: {testShoutoutUser?.username}</DialogTitle>
            <DialogDescription>
              {testShoutoutMutation.isPending 
                ? "Fetching latest clip from Twitch..." 
                : testClip 
                  ? "Preview of their latest Twitch clip"
                  : "Loading clip..."}
            </DialogDescription>
          </DialogHeader>
          {testShoutoutMutation.isPending ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : testClip ? (
            <div className="space-y-4">
              <div className="aspect-video w-full">
                <iframe
                  src={`https://clips.twitch.tv/embed?clip=${testClip.url.split('/').pop()}&parent=${window.location.hostname}&autoplay=true`}
                  className="w-full h-full rounded-md"
                  allowFullScreen
                  title={testClip.title}
                  data-testid="iframe-test-clip"
                />
              </div>
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm font-medium text-foreground mb-1">{testClip.title}</p>
                <a 
                  href={testClip.url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs text-primary hover:underline"
                >
                  Open clip in new tab →
                </a>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
      {/* MIP Profile Modal */}
      <Dialog open={!!selectedVip} onOpenChange={(open) => {
        if (!open) setSelectedVip(null);
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>MIP Profile{selectedVip ? `: ${selectedVip.username}` : ""}</DialogTitle>
            <DialogDescription>Details for this MIP user.</DialogDescription>
          </DialogHeader>
          {selectedVip && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12 border-2 border-primary">
                  {selectedVip.profileImageUrl ? (
                    <AvatarImage src={selectedVip.profileImageUrl} alt={selectedVip.username} />
                  ) : null}
                  <AvatarFallback className="bg-primary text-primary-foreground">
                    {selectedVip.username.substring(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-semibold text-lg">{selectedVip.username}</p>
                  {selectedVip.followerCount !== undefined && (
                    <p className="text-sm text-muted-foreground">
                      {selectedVip.followerCount.toLocaleString()} followers
                    </p>
                  )}
                </div>
              </div>
              <div className="space-y-1 text-sm text-muted-foreground">
                {selectedVip.isLive && (
                  <p>
                    Currently <span className="font-semibold text-destructive">LIVE</span>
                    {selectedVip.viewerCount !== undefined && ` for ${selectedVip.viewerCount.toLocaleString()} viewers`}
                    {selectedVip.game && ` in ${selectedVip.game}`}
                  </p>
                )}
                <p>MIP user ID: {selectedVip.userId}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}



