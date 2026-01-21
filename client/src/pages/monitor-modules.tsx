import React from "react";
import { useQuery } from "@tanstack/react-query";

export type MonitorModuleType =
  | "none"
  | "twitch_live_video"
  | "vip_users"
  | "raid_summary"
  | "clip_now"
  | "ai_quick_settings"
  | "followers_summary"
  | "moderation_log"
  | "redeems"
  | "obs_status"
  | "vtube_studio";

interface MonitorModuleDefinition {
  type: MonitorModuleType;
  label: string;
  component: React.ComponentType;
}

const PlaceholderModule: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex h-full w-full items-center justify-center px-3 text-center text-xs text-muted-foreground">
    {label} module coming soon.
  </div>
);

const EmptyModule: React.FC = () => (
  <div className="flex h-full w-full items-center justify-center px-3 text-center text-xs text-muted-foreground">
    No module assigned to this slot.
  </div>
);

const TwitchLiveVideoModule: React.FC = () => {
  const { data: twitchStatus, isLoading: isStatusLoading } = useQuery({
    queryKey: ["/api/twitch/status"],
  });

  const { data: authStatus, isLoading: isAuthLoading } = useQuery({
    queryKey: ["/api/auth/twitch/status"],
    retry: false,
  });

  const channelName =
    twitchStatus?.channel ||
    authStatus?.twitchUsername ||
    authStatus?.twitchDisplayName;

  const parentHost =
    typeof window !== "undefined" && window.location.hostname
      ? window.location.hostname
      : "localhost";

  if (isStatusLoading || isAuthLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
        Loading Twitch status...
      </div>
    );
  }

  if (!channelName) {
    return (
      <div className="flex h-full w-full items-center justify-center px-3 text-center text-xs text-muted-foreground">
        No Twitch channel detected. Connect Twitch in Settings, then return to
        the Monitor.
      </div>
    );
  }

  const src = `https://player.twitch.tv/?channel=${encodeURIComponent(
    channelName
  )}&parent=${encodeURIComponent(parentHost)}&muted=true`;

  return (
    <div className="flex h-full w-full">
      <iframe
        key={src}
        src={src}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="h-full w-full rounded-sm border"
        title="Twitch Live Video"
      />
    </div>
  );
};

const VipUsersModule: React.FC = () => (
  <PlaceholderModule label="MIP Users" />
);

const RaidSummaryModule: React.FC = () => (
  <PlaceholderModule label="Raid Summary" />
);

const ClipNowModule: React.FC = () => (
  <PlaceholderModule label="Clip-Now" />
);

const AiQuickSettingsModule: React.FC = () => (
  <PlaceholderModule label="StreamDachi AI Quick Settings" />
);

const FollowersSummaryModule: React.FC = () => (
  <PlaceholderModule label="Followers / Subscribers Summary" />
);

const ModerationLogModule: React.FC = () => (
  <PlaceholderModule label="Banned / Moderation Log" />
);

const RedeemsModule: React.FC = () => (
  <PlaceholderModule label="Channel Point Redeems" />
);

const ObsStatusModule: React.FC = () => (
  <PlaceholderModule label="OBS Health / Status" />
);

const VtubeStudioModule: React.FC = () => (
  <PlaceholderModule label="VTube Studio Feed" />
);

export const MONITOR_MODULES: MonitorModuleDefinition[] = [
  { type: "none", label: "Empty / None", component: EmptyModule },
  {
    type: "twitch_live_video",
    label: "Twitch Live Video",
    component: TwitchLiveVideoModule,
  },
  { type: "vip_users", label: "MIP Users", component: VipUsersModule },
  { type: "raid_summary", label: "Raid Summary", component: RaidSummaryModule },
  { type: "clip_now", label: "Clip-Now", component: ClipNowModule },
  {
    type: "ai_quick_settings",
    label: "StreamDachi AI Quick Settings",
    component: AiQuickSettingsModule,
  },
  {
    type: "followers_summary",
    label: "Followers / Subscribers Summary",
    component: FollowersSummaryModule,
  },
  {
    type: "moderation_log",
    label: "Banned / Moderation Log",
    component: ModerationLogModule,
  },
  {
    type: "redeems",
    label: "Channel Point Redeems",
    component: RedeemsModule,
  },
  { type: "obs_status", label: "OBS Health / Status", component: ObsStatusModule },
  {
    type: "vtube_studio",
    label: "VTube Studio Feed",
    component: VtubeStudioModule,
  },
];

export const getMonitorModuleByType = (
  type: MonitorModuleType
): MonitorModuleDefinition | undefined =>
  MONITOR_MODULES.find((mod) => mod.type === type);
