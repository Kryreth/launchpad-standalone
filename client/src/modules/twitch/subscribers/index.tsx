import { useEffect, useMemo, useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";

type SubscribersTab = "all" | "new" | "unsubscribers";

interface SubscriberItem {
  userId: string;
  username: string;
  subscribedAt: string | null;
  tier?: string | null;
}

interface UnsubscriberItem {
  userId: string;
  username: string;
  unsubscribedAt: string | null;
  reason?: string | null;
}

interface SubscribersSummaryResponse {
  totalSubscribers?: number;
  allSubscribers: SubscriberItem[];
  newSubscribers: SubscriberItem[];
  unsubscribers: UnsubscriberItem[];
}

function openTwitchProfile(username?: string | null) {
  if (!username) return;
  const url = `https://twitch.tv/${encodeURIComponent(username)}`;
  window.open(url, "_blank");
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Unknown";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Unknown";
  return d.toLocaleString();
}

interface ListProps {
  loading: boolean;
  items: any[];
  emptyLabel: string;
  mode: "sub" | "unsub";
}

function SubscribersList({ loading, items, emptyLabel, mode }: ListProps) {
  return (
    <ScrollArea className="h-full rounded-lg border border-slate-700/70 bg-slate-950/60 p-2">
      {loading ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-[58px] w-full rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex h-[180px] items-center justify-center text-sm text-slate-300">
          {emptyLabel}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {items.map((item: any) => (
            <button
              key={`${item.userId}-${item.username}-${item.subscribedAt ?? item.unsubscribedAt ?? ""}`}
              type="button"
              onClick={() => openTwitchProfile(item.username)}
              className="group w-full rounded-xl border border-slate-700/70 bg-slate-950/70 p-3 text-left shadow-sm transition hover:border-fuchsia-400/60 hover:bg-slate-950"
              title="Open Twitch profile"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="truncate text-sm font-semibold text-slate-100">
                      {item.username}
                    </div>
                    {mode === "unsub" ? (
                      <Badge variant="outline" className="border-pink-300/60 text-[10px] text-pink-200">
                        UNSUB
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-fuchsia-300/60 text-[10px] text-fuchsia-200">
                        SUB
                      </Badge>
                    )}
                    {mode === "sub" && item.tier ? (
                      <Badge variant="outline" className="border-sky-300/50 text-[10px] text-sky-200">
                        T{String(item.tier)}
                      </Badge>
                    ) : null}
                  </div>

                  <div className="mt-0.5 text-[11px] text-slate-300">
                    {mode === "unsub" ? (
                      <>Unsubscribed: {formatDate(item.unsubscribedAt)}</>
                    ) : (
                      <>Subscribed: {formatDate(item.subscribedAt)}</>
                    )}
                  </div>

                  {mode === "unsub" && item.reason ? (
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      {String(item.reason)}
                    </div>
                  ) : null}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </ScrollArea>
  );
}

export default function SubscribersModule() {
  const [tab, setTab] = useState<SubscribersTab>("all");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<SubscribersSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | null = null;

    async function load() {
      try {
        if (cancelled) return;
        setError(null);
        setLoading(true);

        const params = new URLSearchParams();
        if (search.trim().length > 0) {
          params.set("search", search.trim());
        }

        const res = await fetch(`/api/subscribers/summary?${params.toString()}`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const json = (await res.json()) as SubscribersSummaryResponse;
        if (cancelled) return;
        setData(json);
      } catch (err: any) {
        if (cancelled) return;
        console.error("Failed to load subscribers summary:", err);
        setError("Failed to load subscribers");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();
    interval = setInterval(load, 3000); // refresh every 3s for near real-time updates

    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
    };
  }, [search]);

  const counts = useMemo(
    () => ({
      all: data?.allSubscribers.length ?? 0,
      new: data?.newSubscribers.length ?? 0,
      unsubscribers: data?.unsubscribers.length ?? 0,
      total: data?.totalSubscribers ?? (data?.allSubscribers.length ?? 0),
    }),
    [data]
  );

  const list = useMemo(() => {
    if (!data) {
      return { items: [], emptyLabel: "No subscribers yet.", mode: "sub" as const };
    }
    if (tab === "unsubscribers") {
      return { items: data.unsubscribers, emptyLabel: "No unsubscribers yet.", mode: "unsub" as const };
    }
    if (tab === "new") {
      return { items: data.newSubscribers, emptyLabel: "No new subscribers yet.", mode: "sub" as const };
    }
    return { items: data.allSubscribers, emptyLabel: "No subscribers yet.", mode: "sub" as const };
  }, [data, tab]);

  return (
    <div className="flex h-full flex-col text-xs">
      {/* Neon frame around the whole module */}
      <div className="flex h-full flex-col rounded-xl border border-fuchsia-500/40 bg-gradient-to-b from-slate-950/80 via-slate-900/70 to-slate-950/90 px-2 py-2 shadow-[0_0_18px_rgba(217,70,239,0.30)]">
        {/* Top bar */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subscribers…"
            className="h-8 max-w-[60%] border-fuchsia-500/40 bg-slate-950/70 text-[11px] placeholder:text-[11px] placeholder:text-slate-400 focus-visible:ring-fuchsia-400/60"
          />
          <div className="flex flex-col items-end leading-tight">
            <span className="bg-gradient-to-r from-fuchsia-300 via-pink-400 to-sky-400 bg-clip-text text-[11px] font-semibold uppercase tracking-[0.14em] text-transparent">
              Subscribers
            </span>
            <span className="text-[10px] text-slate-400">
              Total: {counts.total}
            </span>
          </div>
        </div>

        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as SubscribersTab)}
          className="flex flex-1 flex-col"
        >
          <div className="mb-2 flex items-center justify-center">
            <TabsList className="inline-flex h-8 items-center justify-center rounded-full border border-fuchsia-500/40 bg-slate-950/60 px-1 shadow-[0_0_12px_rgba(217,70,239,0.30)]">
              <TabsTrigger
                value="all"
                className="mx-1 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-100 data-[state=active]:bg-fuchsia-500/90 data-[state=active]:text-slate-950 data-[state=active]:shadow-[0_0_10px_rgba(217,70,239,0.85)]"
              >
                <span className="flex items-center gap-1">
                  <span>All</span>
                  <Badge variant="outline" className="border-fuchsia-300/60 text-[10px] text-fuchsia-200">
                    {counts.all}
                  </Badge>
                </span>
              </TabsTrigger>

              <TabsTrigger
                value="new"
                className="mx-1 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-100 data-[state=active]:bg-emerald-500/90 data-[state=active]:text-slate-950 data-[state=active]:shadow-[0_0_10px_rgba(16,185,129,0.8)]"
              >
                <span className="flex items-center gap-1">
                  <span>New</span>
                  <Badge variant="outline" className="border-emerald-300/60 text-[10px] text-emerald-200">
                    {counts.new}
                  </Badge>
                </span>
              </TabsTrigger>

              <TabsTrigger
                value="unsubscribers"
                className="mx-1 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-100 data-[state=active]:bg-pink-500/90 data-[state=active]:text-slate-950 data-[state=active]:shadow-[0_0_10px_rgba(236,72,153,0.85)]"
              >
                <span className="flex items-center gap-1">
                  <span>Unsubs</span>
                  <Badge variant="outline" className="border-pink-300/60 text-[10px] text-pink-200">
                    {counts.unsubscribers}
                  </Badge>
                </span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Content */}
          <div className="mt-1 flex-1">
            {error && (
              <div className="mb-2 rounded-md border border-rose-500/50 bg-rose-950/40 px-2 py-1 text-[11px] text-rose-200">
                {error}
              </div>
            )}

            <TabsContent value="all" className="mt-0 h-full">
              <SubscribersList loading={loading} items={list.items} emptyLabel={list.emptyLabel} mode={list.mode} />
            </TabsContent>

            <TabsContent value="new" className="mt-0 h-full">
              <SubscribersList loading={loading} items={list.items} emptyLabel={list.emptyLabel} mode={list.mode} />
            </TabsContent>

            <TabsContent value="unsubscribers" className="mt-0 h-full">
              <SubscribersList loading={loading} items={list.items} emptyLabel={list.emptyLabel} mode={list.mode} />
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
}
