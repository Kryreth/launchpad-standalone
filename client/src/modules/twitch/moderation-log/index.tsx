export default function ModerationLogModule() {
  return (
    <div className="flex h-full flex-col justify-between text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">Moderation Actions</h3>
        <p className="text-xs text-muted-foreground">
          Real-time stream of moderation events such as deleted messages, timeouts, bans, and auto-moderation hits,
          including which bot or moderator performed the action.
        </p>
      </div>
      <div className="mt-4 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        Connect this module to your moderation event feed so you can see exactly what was blocked and why while you
        are live. Use it alongside the other monitor tiles to keep a high-level view of chat health.
      </div>
    </div>
  );
}
