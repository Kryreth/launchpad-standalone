export default function BitsModule() {
  return (
    <div className="flex h-full flex-col justify-between text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">Bits Activity</h3>
        <p className="text-xs text-muted-foreground">
          Tracks viewers who cheer with bits, including how many bits they sent, when they sent them, and their
          running totals. Names are clickable to open their Twitch profiles.
        </p>
      </div>
      <div className="mt-4 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        Use this module to surface top bit contributors and recent bit spikes. Connect it to your Twitch EventSub or
        PubSub listener to replace this placeholder with live data rows.
      </div>
    </div>
  );
}
