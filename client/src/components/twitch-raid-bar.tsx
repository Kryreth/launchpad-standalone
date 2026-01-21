import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { UserProfile } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface EnhancedMIP extends UserProfile {
  profileImageUrl?: string | null;
  followerCount?: number;
  isLive?: boolean;
  viewerCount?: number;
  game?: string;
}

interface TwitchStatus {
  connected: boolean;
  channel: string | null;
  messageCount: number;
  followerCount?: number;
}

function formatFollowerCount(count?: number | null): string {
  if (count == null || Number.isNaN(count) || count < 0) {
    return "0";
  }

  if (count < 1000) {
    return count.toString();
  }

  const scaled = count / 1000;
  // e.g. 2302 -> "2.302k"
  return `${scaled.toFixed(3)}k`;
}

export function TwitchRaidBar() {
  const { toast } = useToast();

  const { data: twitchStatus } = useQuery<TwitchStatus>({
    queryKey: ["/api/twitch/status"],
    refetchInterval: 5000,
  });

  const { data: vips = [], isLoading } = useQuery<EnhancedMIP[]>({
    queryKey: ["/api/users/vips/enhanced"],
    refetchInterval: 60000, // keep status reasonably fresh
  });
  const [quickAddUsername, setQuickAddUsername] = useState("");
  const [showQuickAdd, setShowQuickAdd] = useState(false);

  const addVipMutation = useMutation({
    mutationFn: async (username: string) => {
      const response = await fetch("/api/users");
      const users: UserProfile[] = await response.json();
      const existingUser = users.find(
        (u) => u.username.toLowerCase() === username.toLowerCase()
      );

      if (existingUser) {
        const res = await apiRequest(
          "PATCH",
          `/api/users/${existingUser.userId}/vip`,
          { isVip: true }
        );
        return await res.json();
      } else {
        const userRes = await apiRequest("POST", "/api/users", {
          userId: `manual_${username}_${Date.now()}`,
          username,
          isVip: true,
          isMod: false,
          isSubscriber: false,
        });
        if (!userRes.ok) {
          throw new Error("Failed to create MIP user");
        }
        const created = await userRes.json();
        const vipRes = await apiRequest(
          "PATCH",
          `/api/users/${created.userId}/vip`,
          { isVip: true }
        );
        if (!vipRes.ok) {
          throw new Error("Failed to mark user as MIP");
        }
        return await vipRes.json();
      }
    },
    onSuccess: () => {
      setQuickAddUsername("");
      queryClient.invalidateQueries({ queryKey: ["/api/users/vips/enhanced"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users/vips"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Raid target added",
        description: "User has been added to your MIP raid targets.",
      });
    },
    onError: () => {
      toast({
        title: "Failed to add raid target",
        description: "Unable to add this user as a MIP. Please try again.",
        variant: "destructive",
      });
    },
  });


  const raidMutation = useMutation({
    mutationFn: async (username: string) => {
      const res = await apiRequest("POST", "/api/raids/start", { username });
      if (!res.ok) {
        throw new Error("Failed to start raid");
      }
      return res.json();
    },
    onSuccess: async (_data, username) => {
      toast({
        title: "Raid started",
        description: `Raiding ${username} now.`,
      });
      await queryClient.invalidateQueries({
        queryKey: ["/api/users/vips/enhanced"],
      });
    },
    onError: (error: unknown) => {
      console.error("Failed to start raid:", error);
      toast({
        title: "Raid failed",
        description: "Unable to start raid. Please try again.",
        variant: "destructive",
      });
    },
  });

  const hasRaidTargets = vips.length > 0;

  const statusDotClass =
    twitchStatus?.connected && hasRaidTargets
      ? "bg-emerald-400 animate-pulse"
      : "bg-muted-foreground";

  return (
    <Card className="mb-4 border border-border/60 bg-card/80 backdrop-blur">
      <CardContent className="py-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className={`h-2 w-2 rounded-full ${statusDotClass}`} />
            <span className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
              RAID TARGETS
            </span>
            {hasRaidTargets && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                {vips.length} configured
              </Badge>
            )}
            <div className="flex items-center gap-1 ml-2">
              <Button
                size="icon"
                variant="ghost"
                className="h-6 w-6 rounded-full border border-border/60"
                onClick={() => setShowQuickAdd((prev) => !prev)}
                title="Quick add raid target"
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>
          </div>

          {isLoading && (
            <span className="text-[10px] text-muted-foreground">
              Updating...
            </span>
          )}
        </div>

        {showQuickAdd && (
          <div className="mb-2 flex items-center gap-2 pl-6 pr-2">
            <Input
              placeholder="Add Twitch username..."
              value={quickAddUsername}
              onChange={(e) => setQuickAddUsername(e.target.value)}
              className="h-7 text-xs max-w-[220px]"
              onKeyDown={(e) => {
                if (e.key === "Enter" && quickAddUsername.trim()) {
                  addVipMutation.mutate(quickAddUsername.trim());
                }
              }}
            />
            <Button
              size="sm"
              className="h-7 px-2 text-[11px]"
              disabled={!quickAddUsername.trim() || addVipMutation.isPending}
              onClick={() => quickAddUsername.trim() && addVipMutation.mutate(quickAddUsername.trim())}
            >
              {addVipMutation.isPending ? "Adding..." : "Add"}
            </Button>
          </div>
        )}


        <ScrollArea orientation="horizontal" className="w-full">
          <div className="flex gap-3 pb-2">
            {!hasRaidTargets ? (
              <div className="text-xs text-muted-foreground">
                No MIP raid targets configured yet. Add MIPs in the MIP
                Management page to see them here.
              </div>
            ) : (
              vips.slice(0, 8).map((vip) => {
                const initials =
                  (vip.username && vip.username[0]?.toUpperCase()) || "?";
                const followers = formatFollowerCount(vip.followerCount);
                const isLive = Boolean(vip.isLive);

                return (
                  <div
                    key={vip.id}
                    className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2 min-w-[220px] max-w-[260px]"
                  >
                    <Avatar className="h-10 w-10 shrink-0">
                      {vip.profileImageUrl ? (
                        <AvatarImage
                          src={vip.profileImageUrl}
                          alt={vip.username ?? ""}
                        />
                      ) : null}
                      <AvatarFallback>{initials}</AvatarFallback>
                    </Avatar>

                    <div className="flex flex-col flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="truncate">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold truncate">
                              {vip.username}
                            </span>
                            <Badge
                              variant={isLive ? "destructive" : "outline"}
                              className="text-[10px] px-1.5 py-0"
                            >
                              {isLive ? "LIVE" : "Offline"}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="truncate">
                          Followers:{" "}
                          <span className="font-medium">{followers}</span>
                        </span>
                        {vip.viewerCount != null && vip.viewerCount > 0 && (
                          <span className="truncate">
                            {vip.viewerCount} viewers
                          </span>
                        )}
                      </div>

                      {vip.game && (
                        <div className="mt-0.5 text-[11px] text-muted-foreground truncate">
                          {vip.game}
                        </div>
                      )}

                      {isLive && (
                        <div className="mt-2">
                          <Button
                            size="sm"
                            className="h-7 text-xs w-full"
                            disabled={raidMutation.isPending}
                            onClick={() =>
                              raidMutation.mutate(vip.username ?? "")
                            }
                          >
                            {raidMutation.isPending ? "Starting..." : "Raid Now"}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </CardContent>
    </Card>
  );
}