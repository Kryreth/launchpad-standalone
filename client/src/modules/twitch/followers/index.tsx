import { useEffect, useMemo, useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";

type FollowersTab = "all" | "new" | "unfollowers";

interface FollowerItem {
  userId: string;
  username: string;
  followedAt: string | null;
}

interface NewFollowerItem extends FollowerItem {
  timestamp: string | null;
}

interface UnfollowerItem {
  userId: string;
  username: string;
  unfollowedAt: string | null;
}

interface FollowersSummaryResponse {
  allFollowers: FollowerItem[];
  newFollowers: NewFollowerItem[];
  unfollowers: UnfollowerItem[];
}

export default function FollowersModule() {
  const [tab, setTab] = useState<FollowersTab>("all");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<FollowersSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Poll followers in near-real-time so the monitor stays fresh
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

        const res = await fetch(`/api/followers/summary?${params.toString()}`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const json = (await res.json()) as FollowersSummaryResponse;
        if (cancelled) return;
        setData(json);
      } catch (err: any) {
        if (cancelled) return;
        console.error("Failed to load followers summary:", err);
        setError("Failed to load followers");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();
    interval = setInterval(load, 2000); // refresh every 2s for near real-time updates

    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
    };
  }, [search]);

  const counts = useMemo(
    () => ({
      all: data?.allFollowers.length ?? 0,
      new: data?.newFollowers.length ?? 0,
      unfollowers: data?.unfollowers.length ?? 0,
    }),
    [data]
  );

  const activeList = useMemo(() => {
    if (!data) return [];
    switch (tab) {
      case "all":
        return data.allFollowers;
      case "new":
        return data.newFollowers;
      case "unfollowers":
        return data.unfollowers;
      default:
        return [];
    }
  }, [data, tab]);

  const formatDate = (value: string | null | undefined) => {
    if (!value) return "Unknown";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "Unknown";
    return d.toLocaleString();
  };

  return (
    <div className="flex h-full flex-col text-xs">
      {/* Neon frame around the whole module */}
      <div className="flex h-full flex-col rounded-xl border border-cyan-500/40 bg-gradient-to-b from-slate-950/80 via-slate-900/70 to-slate-950/90 px-2 py-2 shadow-[0_0_18px_rgba(34,211,238,0.35)]">
        {/* Top bar: search on left, small neon title on right */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search followers…"
            className="h-8 max-w-[60%] border-cyan-500/40 bg-slate-950/70 text-[11px] placeholder:text-[11px] placeholder:text-slate-400 focus-visible:ring-cyan-400/60"
          />
          <div className="flex flex-col items-end leading-tight">
            <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 bg-clip-text text-[11px] font-semibold uppercase tracking-[0.14em] text-transparent">
              Followers
            </span>
            <span className="text-[10px] text-slate-400">
              Live monitor
            </span>
          </div>
        </div>

        {/* Tabs row */}
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as FollowersTab)}
          className="flex flex-1 flex-col"
        >
          <div className="mb-2 flex items-center justify-center">
            <TabsList className="inline-flex h-8 items-center justify-center rounded-full border border-cyan-500/40 bg-slate-950/60 px-1 shadow-[0_0_12px_rgba(34,211,238,0.35)]">
              <TabsTrigger
                value="all"
                className="mx-1 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-100 data-[state=active]:bg-cyan-500/90 data-[state=active]:text-slate-950 data-[state=active]:shadow-[0_0_10px_rgba(34,211,238,0.8)]"
              >
                <span className="flex items-center gap-1">
                  <span>All</span>
                  <Badge
                    variant="outline"
                    className="border-cyan-300/60 text-[10px] text-cyan-200"
                  >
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
                  <Badge
                    variant="outline"
                    className="border-emerald-300/60 text-[10px] text-emerald-200"
                  >
                    {counts.new}
                  </Badge>
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="unfollowers"
                className="mx-1 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-100 data-[state=active]:bg-fuchsia-500/90 data-[state=active]:text-slate-950 data-[state=active]:shadow-[0_0_10px_rgba(217,70,239,0.8)]"
              >
                <span className="flex items-center gap-1">
                  <span>Unfollowers</span>
                  <Badge
                    variant="outline"
                    className="border-fuchsia-300/60 text-[10px] text-fuchsia-200"
                  >
                    {counts.unfollowers}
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
              <FollowersList
                loading={loading}
                items={data?.allFollowers ?? []}
                emptyLabel="No followers found."
                mode="follow"
                formatDate={formatDate}
              />
            </TabsContent>

            <TabsContent value="new" className="mt-0 h-full">
              <FollowersList
                loading={loading}
                items={data?.newFollowers ?? []}
                emptyLabel="No new followers yet."
                mode="follow"
                formatDate={formatDate}
              />
            </TabsContent>

            <TabsContent value="unfollowers" className="mt-0 h-full">
              <FollowersList
                loading={loading}
                items={data?.unfollowers ?? []}
                emptyLabel="No unfollowers yet."
                mode="unfollow"
                formatDate={formatDate}
              />
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
}

interface FollowersListProps {
  loading: boolean;
  items: any[];
  emptyLabel: string;
  mode: "follow" | "unfollow";
  formatDate: (value: string | null | undefined) => string;
}

function FollowersList({ loading, items, emptyLabel, mode, formatDate }: FollowersListProps) {
  return (
    <ScrollArea className="h-[230px] rounded-lg border border-slate-700/70 bg-slate-950/60 p-2">
      {loading ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton
              key={idx}
              className="h-12 rounded-md bg-slate-800/70"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex h-full items-center justify-center text-[11px] text-slate-400">
          {emptyLabel}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.userId + (mode === "unfollow" ? "-unf" : "-fol")}
              className="flex flex-col rounded-md border border-slate-700/80 bg-slate-900/80 px-2 py-1.5 shadow-[0_0_10px_rgba(15,23,42,0.9)]"
            >
              <div className="flex items-center justify-between">
                <span className="truncate text-[12px] font-medium text-slate-100">
                  {item.username}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300">
                {mode === "unfollow" ? (
                  <>Unfollowed: {formatDate(item.unfollowedAt)}</>
                ) : (
                  <>Followed: {formatDate(item.followedAt)}</>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </ScrollArea>
  );
}
