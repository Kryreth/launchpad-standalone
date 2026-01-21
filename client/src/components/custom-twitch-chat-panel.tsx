import { useEffect, useMemo, useRef, useState } from "react";
import type { ChatMessageWithAnalysis } from "@shared/schema";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";

type WebSocketStatus = "idle" | "connecting" | "open" | "closed" | "error";

interface CustomTwitchChatPanelProps {
  channelName: string;
}

interface TwitchLineProps {
  message: ChatMessageWithAnalysis;
  color: string;
  onOpenProfile: () => void;
  onCommand: (command: string) => void;
}

function TwitchLine({ message, color, onOpenProfile, onCommand }: TwitchLineProps) {
  return (
    <div className="px-2 py-[1px] hover:bg-[#1f1f23]">
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <button
            type="button"
            className="font-semibold text-[13px] whitespace-nowrap focus:outline-none"
            style={{ color }}
            onClick={onOpenProfile}
          >
            {message.username}
          </button>
        </ContextMenuTrigger>
        <ContextMenuContent className="w-44 text-xs">
          <ContextMenuItem onClick={onOpenProfile}>Open profile in browser</ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={() => onCommand(`/shoutout ${message.username}`)}>
            Shoutout
          </ContextMenuItem>
          <ContextMenuItem onClick={() => onCommand(`/raid ${message.username}`)}>
            Raid
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={() => onCommand(`/timeout ${message.username} 600`)}>
            Timeout 10 minutes
          </ContextMenuItem>
          <ContextMenuItem onClick={() => onCommand(`/ban ${message.username}`)}>
            Ban
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      <span className="ml-1 text-[13px] text-[#efeff1] break-words align-baseline">
        {message.message}
      </span>
    </div>
  );
}

export function CustomTwitchChatPanel({ channelName }: CustomTwitchChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessageWithAnalysis[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [wsStatus, setWsStatus] = useState<WebSocketStatus>("idle");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Map usernames -> a single stable color, based on the earliest non-empty userColor
  const usernameColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const msg of messages) {
      const key = (msg.username || "").toLowerCase();
      if (!key) continue;
      if (!map.has(key) && msg.userColor) {
        map.set(key, msg.userColor);
      }
    }
    return map;
  }, [messages]);

  // Initial load from REST API (backed by SQLite)
  useEffect(() => {
    let cancelled = false;

    const loadInitialMessages = async () => {
      try {
        const res = await fetch("/api/messages");
        if (!res.ok) {
          throw new Error((await res.text()) || res.statusText);
        }
        const data = (await res.json()) as ChatMessageWithAnalysis[];
        if (!cancelled) {
          setMessages(data);
          setLoaded(true);
        }
      } catch (error) {
        console.error("[CustomTwitchChatPanel] Failed to load messages:", error);
        if (!cancelled) {
          setLoaded(true);
        }
      }
    };

    loadInitialMessages();

    return () => {
      cancelled = true;
    };
  }, []);

  // Scroll after initial load
  useEffect(() => {
    if (!loaded) return;
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
  }, [loaded]);

  // Scroll on new message
  useEffect(() => {
    if (!messages.length) return;
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // WebSocket subscription to live Twitch events
  useEffect(() => {
    try {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = window.location.host;
      const wsUrl = `${protocol}//${host}/ws`;

      setWsStatus("connecting");
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        setWsStatus("open");
      };

      ws.onerror = (event) => {
        console.error("[CustomTwitchChatPanel] WebSocket error:", event);
        setWsStatus("error");
      };

      ws.onclose = () => {
        setWsStatus("closed");
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data as string);
          if (payload?.event === "new_message" && payload.data) {
            const msg = payload.data as ChatMessageWithAnalysis;
            setMessages((previous) => {
              const next = [...previous, msg];
              return next.length > 400 ? next.slice(next.length - 400) : next;
            });
          }
        } catch (error) {
          console.error("[CustomTwitchChatPanel] Failed to parse WebSocket message:", error);
        }
      };

      return () => {
        ws.close();
      };
    } catch (error) {
      console.error("[CustomTwitchChatPanel] Failed to connect WebSocket:", error);
      setWsStatus("error");
    }
  }, []);

  async function sendChat(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;

    try {
      const res = await fetch("/api/twitch/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });

      if (!res.ok) {
        console.error("[CustomTwitchChatPanel] Failed to send Twitch chat message:", await res.text());
      }
    } catch (error) {
      console.error("[CustomTwitchChatPanel] Error sending Twitch chat message:", error);
    }
  }

  async function handleSend() {
    if (sending) return;
    const text = draft.trim();
    if (!text) return;

    setSending(true);
    try {
      await sendChat(text);
      setDraft("");
    } finally {
      setSending(false);
    }
  }

  async function handleCommand(command: string) {
    await sendChat(command);
  }

  function openProfile(username: string) {
    if (!username) return;
    const url = `https://twitch.tv/${encodeURIComponent(username)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  const isWsLive = wsStatus === "open";

  return (
    <div className="flex h-full flex-col bg-[#18181b] text-[#efeff1] text-[13px]">
      {/* Messages */}
      <div className="flex-1 min-h-0">
        <ScrollArea className="h-full">
          <div className="pt-2 pb-1">
            {loaded && messages.length === 0 && (
              <div className="px-2 text-[12px] text-[#adadb8]">
                Welcome to the chat room!
              </div>
            )}

            {messages.map((message) => {
              const key = (message.username || "").toLowerCase();
              const color = usernameColorMap.get(key) ?? "#a970ff";

              return (
                <TwitchLine
                  key={message.id}
                  message={message}
                  color={color}
                  onOpenProfile={() => openProfile(message.username)}
                  onCommand={handleCommand}
                />
              );
            })}

            <div ref={bottomRef} />
          </div>
        </ScrollArea>
      </div>

      {/* Input like Twitch bottom bar */}
      <div className="border-t border-[#2f2f35] bg-[#18181b] px-2 py-2">
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSend();
          }}
        >
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={`Send a message as ${channelName}`}
            className="flex-1 bg-[#0e0e10] border-[#3a3a3d] text-[13px] h-9 rounded-md"
          />
          <Button
            type="submit"
            size="sm"
            disabled={sending || !draft.trim()}
            className="h-9 px-4 rounded-md text-[13px] font-semibold"
            style={{
              backgroundColor: "#9146FF",
              borderColor: "#9146FF",
            }}
          >
            Chat
          </Button>
        </form>

        <div className="mt-1 flex items-center justify-between text-[10px] text-[#adadb8]">
          <span>Custom Twitch-style chat</span>
          <span className={isWsLive ? "text-emerald-400" : "text-[#adadb8]"}>
            {isWsLive ? "Live" : "Offline"}
          </span>
        </div>
      </div>
    </div>
  );
}
