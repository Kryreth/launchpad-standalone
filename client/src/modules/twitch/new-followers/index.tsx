export default function NewFollowersModule() {
  return (
    <div className="flex h-full flex-col justify-between text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">New Followers</h3>
        <p className="text-xs text-muted-foreground">
          Shows viewers who have recently followed the channel, with the exact date and time they joined.
          Names can later be wired to open the viewer&apos;s Twitch profile.
        </p>
      </div>
      <div className="mt-4 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        Connect this module to your Twitch followers feed or database snapshot so each new follow appears
        here in real time or near real time.
      </div>
    </div>
  );
}
