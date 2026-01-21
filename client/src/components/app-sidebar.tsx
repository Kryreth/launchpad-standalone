import { useState } from "react";
import { ChevronDownIcon, ChevronUpIcon } from "@heroicons/react/24/outline";
import { ChartBarIcon, ChatBubbleLeftRightIcon, Cog6ToothIcon, CpuChipIcon, PresentationChartLineIcon, ShieldCheckIcon, BoltIcon, Square3Stack3DIcon, RocketLaunchIcon, SpeakerWaveIcon, CircleStackIcon } from "@heroicons/react/24/outline";
import { SiTwitch } from "react-icons/si";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { Link, useLocation } from "wouter";

const menuItems = [
  {
    title: "Dashboard",
    url: "/",
    icon: ChartBarIcon,
  },
  {
    title: "Monitor",
    url: "/monitor",
    icon: Square3Stack3DIcon,
  },
  {
    title: "Analytics",
    url: "/analytics",
    icon: PresentationChartLineIcon,
  },
  {
    title: "AI Custom Commands",
    url: "/ai-controls",
    icon: CpuChipIcon,
  },
  {
    title: "StreamDachi AI",
    url: "/dachistream",
    icon: BoltIcon,
  },
  {
    title: "MIP Management",
    url: "/vip-management",
    icon: ShieldCheckIcon,
  },
  {
    title: "Raid Management",
    url: "/raid-management",
    icon: RocketLaunchIcon,
  },
  {
    title: "Audio Settings",
    url: "/audio-settings",
    icon: SpeakerWaveIcon,
  },
  {
    title: "Database",
    url: "/database",
    icon: CircleStackIcon,
  },
  {
    title: "Settings",
    url: "/settings",
    icon: Cog6ToothIcon,
  },
];

export function AppSidebar() {
  const [noAiActive, setNoAiActive] = useState(false);

  const [location] = useLocation();
  const [toolsOpen, setToolsOpen] = useState(false);

  return (
    <Sidebar className="border-r border-border">
      <SidebarHeader className="p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary">
            <img src="/app.ico" alt="StreamDachi" className="h-9 w-9" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-sidebar-foreground">StreamDachi</h1>
            <p className="text-xs text-muted-foreground">Dashboard</p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => {
                const isActive = location === item.url;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive} data-testid={`link-${item.title.toLowerCase().replace(' ', '-')}`}>
                      <Link href={item.url}>
                        <item.icon className="h-5 w-5" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}

              <SidebarMenuItem>
                <SidebarMenuButton onClick={() => setToolsOpen((prev) => !prev)}>
                  <span className="flex w-full items-center justify-between">
                    <span>Tools</span>
                    {toolsOpen ? (
                      <ChevronUpIcon className="h-4 w-4" />
                    ) : (
                      <ChevronDownIcon className="h-4 w-4" />
                    )}
                  </span>
                </SidebarMenuButton>
                {toolsOpen && (
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild isActive={location === "/tools/shoutout-player"}>
                        <Link href="/tools/shoutout-player">
                          <span>Shout-out Player</span>
                        </Link>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild isActive={location === "/tools/live-translator"}>
                        <Link href="/tools/live-translator">
                          <span>Live Translator</span>
                        </Link>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
<SidebarMenuSubItem>
  <SidebarMenuSubButton asChild isActive={location === "/tools/voice-chat"}>
    <Link href="/tools/voice-chat">
      <span>Voice Chat</span>
    </Link>
  </SidebarMenuSubButton>
</SidebarMenuSubItem>

<SidebarMenuSubItem>
  <SidebarMenuSubButton asChild isActive={location === "/tools/launchpad"}>
    <Link href="/tools/launchpad">
      <span>LaunchPad</span>
    </Link>
  </SidebarMenuSubButton>
</SidebarMenuSubItem>

                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild isActive={location === "/tools/obs-scanner"}>
                        <Link href="/tools/obs-scanner">
                          <span>OBS Scanner</span>
                        </Link>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                )}
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    
      <SidebarFooter className="border-t border-border px-4 py-4 mt-auto">
        <div className="w-full flex flex-col items-center text-center text-[10px] text-muted-foreground mb-2">
          <span>Note: Global AI stop is not implemented yet.</span>
        </div>
        <div className="w-full flex justify-center">
          <button
            type="button"
            onClick={() => setNoAiActive((prev) => !prev)}
            className={[
              "relative flex items-center justify-center w-28 h-28 md:w-32 md:h-32 transition-all duration-300",
              noAiActive
                ? "drop-shadow-[0_0_22px_rgba(248,113,113,0.95)]"
                : "drop-shadow-[0_0_18px_rgba(148,163,184,0.85)]"
            ].join(" ")}
          >
            <img
              src={noAiActive ? "/noai-stop-red.png" : "/noai-stop-gray.png"}
              alt={noAiActive ? "Global NO AI stop active" : "Global NO AI stop idle"}
              className="w-full h-full object-contain"
            />
          </button>
        </div>
      </SidebarFooter></Sidebar>
  );
}