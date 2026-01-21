import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SiTwitch } from "react-icons/si";
import { getQueryFn } from "@/lib/queryClient";

interface TwitchStatus {
  connected: boolean;
  channel: string | null;
}

interface AuthenticatedUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  twitchUserId: string | null;
  twitchUsername: string | null;
  twitchDisplayName: string | null;
  twitchProfileImageUrl: string | null;
}

export default function LiveChat() {
  const { data: status } = useQuery<TwitchStatus>({
    queryKey: ["/api/twitch/status"],
    refetchInterval: 5000,
  });

  const { data: authenticatedUser } = useQuery<AuthenticatedUser | null>({
    queryKey: ["/api/auth/user"],
    queryFn: getQueryFn<AuthenticatedUser | null>({ on401: "returnNull" }),
    retry: false,
  });

  const [parentHost, setParentHost] = useState<string>("localhost");

  useEffect(() => {
    // In dev this will be localhost, in production whatever host the app is served from.
    try {
      const host = window.location.hostname || "localhost";
      setParentHost(host);
    } catch {
      setParentHost("localhost");
    }
  }, []);

  const channelName = useMemo(() => {
    return (
      status?.channel ||
      authenticatedUser?.twitchUsername ||
      authenticatedUser?.twitchDisplayName ||
      null
    );
  }, [status?.channel, authenticatedUser?.twitchUsername, authenticatedUser?.twitchDisplayName]);

  const chatUrl = useMemo(() => {
    if (!channelName) return null;
    // Official Twitch embed chat
    const base = `https://www.twitch.tv/embed/${encodeURIComponent(
      channelName
    )}/chat`;
    const params = new URLSearchParams({
      parent: parentHost,
      darkpopout: "1",
    });
    return `${base}?${params.toString()}`;
  }, [channelName, parentHost]);

  return (
    <div className="flex flex-col h-full min-h-0 p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-foreground">Live Chat</h1>
        <p className="text-sm text-muted-foreground">
          This is the official Twitch chat embed for your channel. Use it exactly like you would on Twitch:
          send messages, run moderation commands, and manage your community directly from StreamDachi.
        </p>
      </div>

      <Card className="flex-1 flex flex-col min-h-0">
        <CardHeader className="py-3 border-b flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <SiTwitch className="h-5 w-5 text-[#9146FF]" />
            {channelName ? (
              <span>{channelName}&apos;s Twitch Chat</span>
            ) : (
              <span>Twitch Chat</span>
            )}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge
              variant={status?.connected ? "default" : "outline"}
              className="flex items-center gap-1 text-xs"
            >
              <SiTwitch className="h-4 w-4" />
              {status?.connected ? "Connected" : "Not connected"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex-1 min-h-0 p-0">
          {!channelName && (
            <div className="flex h-full items-center justify-center px-6 text-center">
              <p className="max-w-md text-sm text-muted-foreground">
                Twitch chat will appear here once you&apos;ve connected your Twitch
                account and configured your channel in <span className="font-semibold">Settings &gt; Twitch Configuration</span>.
              </p>
            </div>
          )}

          {channelName && !chatUrl && (
            <div className="flex h-full items-center justify-center px-6 text-center">
              <p className="max-w-md text-sm text-muted-foreground">
                Preparing Twitch chat embed&hellip;
              </p>
            </div>
          )}

          {channelName && chatUrl && (
            <div className="relative h-full w-full z-[9999]">
              <iframe
                key={chatUrl}
                src={chatUrl}
                title="Twitch Chat"
                frameBorder="0"
                scrolling="no"
                className="w-full h-full border-0 relative z-[9999]"
                allowFullScreen={false}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
