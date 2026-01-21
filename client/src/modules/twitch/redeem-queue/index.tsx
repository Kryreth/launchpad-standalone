export default function RedeemQueueModule() {
  return (
    <div className="flex h-full flex-col justify-between text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">Redeem Queue</h3>
        <p className="text-xs text-muted-foreground">
          Shows an ordered queue of channel point redeems waiting to be fulfilled. Designed for redemptions that
          require manual action, like &quot;Draw my OC&quot; or &quot;Sing a song&quot;.
        </p>
      </div>
      <div className="mt-4 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        Each queue entry can expose the viewer, reward name, notes, and time of redeem, with controls to mark
        items as in-progress or completed. Wire this to your backend task store to replace this placeholder.
      </div>
    </div>
  );
}
