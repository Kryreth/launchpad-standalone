import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  ContextMenu, 
  ContextMenuTrigger, 
  ContextMenuContent, 
  ContextMenuItem, 
  ContextMenuSeparator 
} from "@/components/ui/context-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { UserProfile, ChatMessage, AiAnalysis, ModerationAction } from "@shared/schema";
import { Search, Download, Users, MessageSquare, Brain } from "lucide-react";

interface UserStats {
  profile: UserProfile;
  messageCount: number;
  lastMessage: string | null;
  avgSentiment: number | null;
}



type SortField = "username" | "firstSeen" | "lastSeen" | "messageCount";
export default function Database() {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const [selectedUser, setSelectedUser] = useState<UserStats | null>(null);

  const [sortField, setSortField] = useState<SortField>("lastSeen");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");


  const handleSort = (field: SortField) => {
    setSortField((prevField) => {
      if (prevField === field) {
        setSortDirection((prevDir) => (prevDir === "asc" ? "desc" : "asc"));
        return prevField;
      }
      setSortDirection("asc");
      return field;
    });
  };

  const sortUsers = (users: UserStats[]): UserStats[] => {
    return [...users].sort((a, b) => {
      let comparison = 0;

      switch (sortField) {
        case "username": {
          const aName = a.profile.username.toLowerCase();
          const bName = b.profile.username.toLowerCase();
          comparison = aName.localeCompare(bName);
          break;
        }
        case "firstSeen": {
          const aTime = new Date(a.profile.firstSeen).getTime();
          const bTime = new Date(b.profile.firstSeen).getTime();
          comparison = aTime - bTime;
          break;
        }
        case "lastSeen": {
          const aTime = new Date(a.profile.lastSeen).getTime();
          const bTime = new Date(b.profile.lastSeen).getTime();
          comparison = aTime - bTime;
          break;
        }
        case "messageCount": {
          comparison = a.messageCount - b.messageCount;
          break;
        }
        default:
          comparison = 0;
      }

      return sortDirection === "asc" ? comparison : -comparison;
    });
  };


  const { data: profiles } = useQuery<UserProfile[]>({
    queryKey: ["/api/users"],
  });

  const { data: messages } = useQuery<ChatMessage[]>({
    queryKey: ["/api/messages"],
  });

  const { data: analyses } = useQuery<AiAnalysis[]>({
    queryKey: ["/api/analyses"],
  });

  const { data: moderationActions = [] } = useQuery<ModerationAction[]>({
    queryKey: ["/api/moderation-actions"],
  });


  // Calculate user stats
  const userStats: UserStats[] = (profiles || []).map(profile => {
    const userMessages = (messages || []).filter(m => m.userId === profile.userId);
    const messageCount = userMessages.length;
    const lastMessage = userMessages[0]?.message || null;
    
    const userAnalyses = (analyses || [])
      .filter(a => userMessages.some(m => m.id === a.messageId))
      .map(a => a.sentimentScore);
    
    const avgSentiment = userAnalyses.length > 0
      ? userAnalyses.reduce((sum, score) => sum + score, 0) / userAnalyses.length
      : null;

    return { profile, messageCount, lastMessage, avgSentiment };
  });

  // Filter users
  const filteredUsers = userStats.filter(stat => {
    const matchesSearch = stat.profile.username.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = 
      roleFilter === "all" ||
      (roleFilter === "vip" && stat.profile.isVip) ||
      (roleFilter === "mod" && stat.profile.isMod) ||
      (roleFilter === "sub" && stat.profile.isSubscriber) ||
      (roleFilter === "follower" && stat.profile.isFollower);
    
    return matchesSearch && matchesRole;
  });


  const baseUsers = filteredUsers.length > 0 ? filteredUsers : userStats;
  const sortedUsers = sortUsers(baseUsers);
  const hasProfiles = userStats.length > 0;


  const handleExportCSV = () => {
    const headers = ["Username", "Role", "Message Count", "Avg Sentiment", "Last Seen"];
    const rows = sortedUsers.map(stat => [
      stat.profile.username,
      getRoleText(stat.profile),
      stat.messageCount.toString(),
      stat.avgSentiment?.toFixed(2) || "N/A",
      new Date(stat.profile.lastSeen).toLocaleString(),
    ]);

    const csv = [headers, ...rows].map(row => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `streamdachi-users-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getRoleText = (profile: UserProfile): string => {
    const roles: string[] = [];
    if (profile.isVip) roles.push("MIP");
    if (profile.isMod) roles.push("Mod");
    if (profile.isSubscriber) roles.push("Sub");
    if (profile.isFollower) roles.push("Follower");
    return roles.length > 0 ? roles.join(", ") : "Viewer";
  };

  const getSentimentBadge = (score: number | null) => {
    if (score === null) return <Badge variant="outline">No Data</Badge>;
    if (score >= 4) return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Positive</Badge>;
    if (score >= 3) return <Badge className="bg-primary/20 text-primary border-primary/30">Neutral</Badge>;
    return <Badge className="bg-red-500/20 text-red-400 border-red-500/30">Negative</Badge>;
  };



  const selectedUserMessages = selectedUser
    ? (messages || []).filter(m => m.userId === selectedUser.profile.userId)
    : [];

  const selectedUserModerationActions = selectedUser
    ? (moderationActions || []).filter(action =>
        action.targetUserId === selectedUser.profile.userId ||
        action.targetUsername?.toLowerCase() === selectedUser.profile.username.toLowerCase()
      )
    : [];


  return (
    <div className="p-6 space-y-6">
  
      <Dialog open={!!selectedUser} onOpenChange={(open) => !open && setSelectedUser(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              {selectedUser ? `User Details - ${selectedUser.profile.username}` : "User Details"}
            </DialogTitle>
            <DialogDescription>
              View detailed information, history, and moderation data for this user.
            </DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <Tabs defaultValue="general">
              <TabsList>
                <TabsTrigger value="general">General</TabsTrigger>
                <TabsTrigger value="roles">Roles &amp; Permissions</TabsTrigger>
                <TabsTrigger value="moderation">Moderation</TabsTrigger>
                <TabsTrigger value="messages">Messages</TabsTrigger>
                <TabsTrigger value="achievements">Achievements</TabsTrigger>
                <TabsTrigger value="commands">Custom Commands</TabsTrigger>
                <TabsTrigger value="stats">Interaction Stats</TabsTrigger>
                <TabsTrigger value="notes">Notes</TabsTrigger>
              </TabsList>

              <TabsContent value="general">
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center gap-4">
                    <Avatar className="h-12 w-12">
                      {selectedUser.profile.profilePictureUrl && (
                        <AvatarImage
                          src={selectedUser.profile.profilePictureUrl}
                          alt={selectedUser.profile.username}
                        />
                      )}
                      <AvatarFallback>
                        {selectedUser.profile.username[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="space-y-1">
                      <div className="font-semibold text-lg">
                        {selectedUser.profile.username}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        First seen:{" "}
                        {new Date(selectedUser.profile.firstSeen).toLocaleString()}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Last seen:{" "}
                        {new Date(selectedUser.profile.lastSeen).toLocaleString()}
                      </div>
                      <div className="text-sm">
                        <a
                          href={selectedUser.profile.twitchUrl || `https://twitch.tv/${selectedUser.profile.username}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary hover:underline"
                        >
                          Open Twitch profile
                        </a>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <span className="font-medium">Role:</span>{" "}
                      {selectedUser.profile.isVip
                        ? "MIP"
                        : selectedUser.profile.isMod
                        ? "Moderator"
                        : selectedUser.profile.isSubscriber
                        ? "Subscriber"
                        : "Viewer"}
                    </div>
                    <div>
                      <span className="font-medium">Total messages:</span>{" "}
                      {selectedUser.messageCount}
                    </div>
                    <div>
                      <span className="font-medium">Last message:</span>{" "}
                      {selectedUser.lastMessage || (
                        <span className="text-muted-foreground">No messages</span>
                      )}
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="roles">
                <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                  <p>
                    This tab will let you adjust MIP, moderator, and other role flags
                    for this user, similar to an &quot;Active Directory&quot; style
                    roles panel. For now it reflects their current detected roles.
                  </p>
                  <ul className="list-disc list-inside">
                    <li>MIP: {selectedUser.profile.isVip ? "Yes" : "No"}</li>
                    <li>Moderator: {selectedUser.profile.isMod ? "Yes" : "No"}</li>
                    <li>Subscriber: {selectedUser.profile.isSubscriber ? "Yes" : "No"}</li>
                    <li>Follower: {selectedUser.profile.isFollower ? "Yes" : "No"}</li>
                  </ul>
                </div>
              </TabsContent>

              <TabsContent value="moderation">
                <ScrollArea className="mt-4 h-64 pr-4">
                  {selectedUserModerationActions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No moderation actions recorded for this user yet.
                    </p>
                  ) : (
                    <div className="space-y-3 text-sm">
                      {selectedUserModerationActions.map(action => {
                        const timestamp = new Date(action.timestamp);
                        const isBan = action.actionType === "ban";
                        const hasDuration = typeof action.duration === "number" && action.duration > 0;
                        let durationLabel = "N/A";
                        if (isBan && !hasDuration) {
                          durationLabel = "∞ (permanent ban)";
                        } else if (hasDuration) {
                          const minutes = Math.round(action.duration / 60);
                          durationLabel = `${minutes} minute${minutes === 1 ? "" : "s"}`;
                        }
                        return (
                          <div
                            key={action.id}
                            className="rounded border border-border p-2 flex flex-col gap-1"
                          >
                            <div className="flex justify-between">
                              <span className="font-medium capitalize">
                                {action.actionType}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {timestamp.toLocaleString()}
                              </span>
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Moderator: {action.moderatorUsername || "Unknown"}
                            </div>
                            <div className="text-xs">
                              Duration: {durationLabel}
                            </div>
                            {action.reason && (
                              <div className="text-xs">
                                Reason: {action.reason}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </ScrollArea>
              </TabsContent>

              <TabsContent value="messages">
                <ScrollArea className="mt-4 h-64 pr-4">
                  {selectedUserMessages.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No messages recorded for this user yet.
                    </p>
                  ) : (
                    <div className="space-y-2 text-sm">
                      {selectedUserMessages.map(message => (
                        <div
                          key={message.id}
                          className="border border-border rounded p-2"
                        >
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>{new Date(message.timestamp).toLocaleString()}</span>
                            <span>Stream: {message.streamId || "N/A"}</span>
                          </div>
                          <div className="mt-1">{message.message}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </TabsContent>

              <TabsContent value="achievements">
                <div className="mt-4 text-sm text-muted-foreground">
                  <p>
                    This tab will summarize milestones like follow age, sub streaks,
                    raids joined, bits used, and other achievements as those metrics
                    are tracked.
                  </p>
                </div>
              </TabsContent>

              <TabsContent value="commands">
                <div className="mt-4 text-sm text-muted-foreground">
                  <p>
                    This tab is reserved for managing custom commands and per-user
                    permissions in StreamDachi.
                  </p>
                </div>
              </TabsContent>

              <TabsContent value="stats">
                <div className="mt-4 text-sm text-muted-foreground">
                  <p>
                    This tab will show deeper interaction statistics for the user,
                    including engagement across multiple streams.
                  </p>
                </div>
              </TabsContent>

              <TabsContent value="notes">
                <div className="mt-4 text-sm text-muted-foreground">
                  <p>
                    This tab can be used for your own notes about the user (for
                    example, relationships, languages, or any other context).
                  </p>
                </div>
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>
      <div>
        <h1 className="text-3xl font-bold mb-2" data-testid="page-title-database">Database Viewer</h1>
        <p className="text-muted-foreground" data-testid="page-description-database">
          Browse all users, messages, and AI analysis data
        </p>
      </div>

      {/* Search and Filters */}
      <Card data-testid="card-user-database">
        <CardHeader>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <CardTitle>User Database</CardTitle>
              <CardDescription>Search and filter all known users</CardDescription>
            </div>
            <Button
              onClick={handleExportCSV}
              variant="outline"
              size="sm"
              data-testid="button-export-csv"
            >
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4 flex-wrap">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by username..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-users"
                />
              </div>
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-[180px]" data-testid="select-role-filter">
                <SelectValue placeholder="Filter by role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Users</SelectItem>
                <SelectItem value="vip">MIPs Only</SelectItem>
                <SelectItem value="mod">Mods Only</SelectItem>
                <SelectItem value="sub">Subs Only</SelectItem>
                <SelectItem value="follower">Followers Only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Users Table */}
          <div className="border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead
                    className="cursor-pointer select-none"
                    onClick={() => handleSort("username")}
                  >
                    User
                  </TableHead>
                  <TableHead
                    className="cursor-pointer select-none"
                    onClick={() => handleSort("firstSeen")}
                  >
                    Joined
                  </TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead
                    className="cursor-pointer select-none"
                    onClick={() => handleSort("messageCount")}
                  >
                    Messages
                  </TableHead>
                  <TableHead>Sentiment</TableHead>
                  <TableHead>Last Message</TableHead>
                  <TableHead
                    className="cursor-pointer select-none"
                    onClick={() => handleSort("lastSeen")}
                  >
                    Last Seen
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!hasProfiles ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground">
                      No users found
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedUsers.map(stat => (
                    <ContextMenu key={stat.profile.id}>
                      <ContextMenuTrigger asChild>
                        <TableRow data-testid={`row-user-${stat.profile.username}`}>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <Avatar className="h-8 w-8">
                                  {stat.profile.profilePictureUrl && (
                                    <AvatarImage
                                      src={stat.profile.profilePictureUrl}
                                      alt={stat.profile.username}
                                    />
                                  )}
                                  <AvatarFallback>
                                    {stat.profile.username[0]?.toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="font-medium">{stat.profile.username}</span>
                              </div>
                              <a
                                href={stat.profile.twitchUrl || `https://twitch.tv/${stat.profile.username}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs text-muted-foreground hover:underline"
                              >
                                View Twitch profile
                              </a>
                            </div>
                          </TableCell>
                      <TableCell data-testid={`text-first-seen-${stat.profile.username}`}>
                        {new Date(stat.profile.firstSeen).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1 flex-wrap">
                          {stat.profile.isVip && (
                            <Badge variant="default" className="bg-purple-500/20 text-purple-400 border-purple-500/30">MIP</Badge>
                          )}
                          {stat.profile.isMod && (
                            <Badge variant="default" className="bg-primary/20 text-primary border-primary/30">Mod</Badge>
                          )}
                          {stat.profile.isSubscriber && (
                            <Badge variant="default" className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Sub</Badge>
                          )}
                          {stat.profile.isFollower && (
                            <Badge variant="default" className="bg-green-500/20 text-green-400 border-green-500/30">Follower</Badge>
                          )}
                          {!stat.profile.isVip && !stat.profile.isMod && !stat.profile.isSubscriber && !stat.profile.isFollower && (
                            <Badge variant="outline">Viewer</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell data-testid={`text-message-count-${stat.profile.username}`}>
                        {stat.messageCount}
                      </TableCell>
                      <TableCell>
                        {getSentimentBadge(stat.avgSentiment)}
                      </TableCell>
                      <TableCell className="max-w-[300px] truncate" data-testid={`text-last-message-${stat.profile.username}`}>
                        {stat.lastMessage || <span className="text-muted-foreground">No messages</span>}
                      </TableCell>
                      <TableCell data-testid={`text-last-seen-${stat.profile.username}`}>
                        {new Date(stat.profile.lastSeen).toLocaleString()}
                      </TableCell>
                        </TableRow>
                      </ContextMenuTrigger>
                      <ContextMenuContent className="w-56">
                        <ContextMenuItem
                          inset
                          onSelect={() => setSelectedUser(stat)}
                        >
                          Open user panel
                        </ContextMenuItem>
                        <ContextMenuSeparator />
                        <ContextMenuItem inset disabled>
                          (More actions coming soon)
                        </ContextMenuItem>
                      </ContextMenuContent>
                    </ContextMenu>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}