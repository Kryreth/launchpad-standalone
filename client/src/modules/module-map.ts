import ActivityModule from "./twitch/activity";
import FollowersModule from "./twitch/followers";
import AIQuickSettingsModule from "./system/ai-quick-settings";
import ClipItNowModule from "./twitch/clip-it-now";
import SubscribersModule from "./twitch/subscribers";
import BitsModule from "./twitch/bits";
import RedeemsModule from "./twitch/redeems";
import RedeemQueueModule from "./twitch/redeem-queue";
import RaidSummaryModule from "./twitch/raid-summary";
import PollsModule from "./twitch/polls";
import VipMembersModule from "./twitch/vip-members";
import ModerationLogModule from "./twitch/moderation-log";
import NewFollowersModule from "./twitch/new-followers";
import UnfollowersModule from "./twitch/unfollowers";
import NewSubscribersModule from "./twitch/new-subscribers";
import UnsubscribersModule from "./twitch/unsubscribers";

export type MonitorModuleType =
  | "recent_activity"
  | "followers_list"
  | "new_followers"
  | "unfollowers"
  | "ai_quick_settings"
  | "clip_it_now"
  | "subscribers"
  | "new_subscribers"
  | "unsubscribers"
  | "bits"
  | "redeems"
  | "redeem_queue"
  | "raid_summary"
  | "polls"
  | "vip_users"
  | "moderation_log";

export interface MonitorModuleDefinition {
  id: MonitorModuleType;
  title: string;
  component: () => JSX.Element;
}

export const MONITOR_MODULES: Record<MonitorModuleType, MonitorModuleDefinition> = {
  recent_activity: {
    id: "recent_activity",
    title: "Recent Activity",
    component: ActivityModule,
  },
  followers_list: {
    id: "followers_list",
    title: "Followers",
    component: FollowersModule,
  },
  new_followers: {
    id: "new_followers",
    title: "New Followers",
    component: NewFollowersModule,
  },
  unfollowers: {
    id: "unfollowers",
    title: "Unfollowers",
    component: UnfollowersModule,
  },
  ai_quick_settings: {
    id: "ai_quick_settings",
    title: "StreamDachi AI Quick Settings",
    component: AIQuickSettingsModule,
  },
  clip_it_now: {
    id: "clip_it_now",
    title: "Clip It Now",
    component: ClipItNowModule,
  },
  subscribers: {
    id: "subscribers",
    title: "Subscribers",
    component: SubscribersModule,
  },
  new_subscribers: {
    id: "new_subscribers",
    title: "New Subscribers",
    component: NewSubscribersModule,
  },
  unsubscribers: {
    id: "unsubscribers",
    title: "Unsubscribers",
    component: UnsubscribersModule,
  },
  bits: {
    id: "bits",
    title: "Bits Activity",
    component: BitsModule,
  },
  redeems: {
    id: "redeems",
    title: "Channel Point Redeems",
    component: RedeemsModule,
  },
  redeem_queue: {
    id: "redeem_queue",
    title: "Redeem Queue",
    component: RedeemQueueModule,
  },
  raid_summary: {
    id: "raid_summary",
    title: "Raid Summary",
    component: RaidSummaryModule,
  },
  polls: {
    id: "polls",
    title: "Polls",
    component: PollsModule,
  },
  vip_users: {
    id: "vip_users",
    title: "StreamDachi MIP Members",
    component: VipMembersModule,
  },
  moderation_log: {
    id: "moderation_log",
    title: "Moderation Actions",
    component: ModerationLogModule,
  },
};

export const MONITOR_MODULE_OPTIONS: MonitorModuleDefinition[] = [
  MONITOR_MODULES.recent_activity,
  MONITOR_MODULES.followers_list,
  MONITOR_MODULES.subscribers,
  MONITOR_MODULES.bits,
  MONITOR_MODULES.redeems,
  MONITOR_MODULES.redeem_queue,
  MONITOR_MODULES.raid_summary,
  MONITOR_MODULES.polls,
  MONITOR_MODULES.vip_users,
  MONITOR_MODULES.moderation_log,
  MONITOR_MODULES.ai_quick_settings,
  MONITOR_MODULES.clip_it_now,
];

export function resolveModule(id: MonitorModuleType): MonitorModuleDefinition {
  return MONITOR_MODULES[id];
}

export type { MonitorModuleType as MonitorModuleTypeExport };
