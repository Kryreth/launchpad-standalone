import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ScrollArea } from "@/components/ui/scroll-area";

type ActivityItem = {
  id: string;
  kind: string;
  title: string;
  username?: string | null;
  detail?: string | null;
  timestamp: number;
};

type ActivityResponse = {
  items: ActivityItem[];
};

function formatWhen(ts: number) {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}

function openTwitchProfile(username?: string | null) {
  if (!username) return;
  const url = `https://twitch.tv/${encodeURIComponent(username)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

export default function ActivityModule() {
  const LIMIT = 10;
  const { data, isLoading, error } = useQuery<ActivityResponse>({
    queryKey: [`/api/monitor/activity?limit=${LIMIT}`],
    refetchInterval: 4000,
  });

  const items = useMemo(() => (data?.items ?? []).slice(0, LIMIT), [data, LIMIT]);

  return (
    <div className="flex h-full flex-col gap-3 text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">Recent Activity</h3>
        <p className="text-xs text-muted-foreground">
          Live feed from your local StreamDachi database (follows, subs, bits, raids, redeems, moderation).
        </p>
      </div>

      <div className="flex-1 min-h-0 rounded-md border border-border">
        {isLoading ? (
          <div className="p-3 text-xs text-muted-foreground">Loading…</div>
        ) : error ? (
          <div className="p-3 text-xs text-red-400">Failed to load activity.</div>
        ) : items.length === 0 ? (
          <div className="p-3 text-xs text-muted-foreground">No activity yet.</div>
        ) : (
          <ScrollArea className="h-full">
            <div className="divide-y divide-border">
              {items.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => openTwitchProfile(it.username)}
                  className="w-full text-left px-3 py-2 hover:bg-muted/40"
                  title={it.username ? `Open ${it.username} on Twitch` : undefined}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                        {it.kind}
                      </div>
                      <div className="truncate">
                        <span className="font-medium">{it.title}</span>
                        {it.detail ? (
                          <span className="text-xs text-muted-foreground"> — {it.detail}</span>
                        ) : null}
                      </div>
                    </div>
                    <div className="shrink-0 text-[11px] text-muted-foreground">
                      {formatWhen(it.timestamp)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </ScrollArea>
        )}
      </div>

      <div className="text-[11px] text-muted-foreground">
        Tip: if this is empty, you likely haven&apos;t received events yet (connect Twitch + chat ingestion).
      </div>
    </div>
  );
}
