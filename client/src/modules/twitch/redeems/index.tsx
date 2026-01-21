export default function RedeemsModule() {
  return (
    <div className="flex h-full flex-col justify-between text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">Channel Point Redeems</h3>
        <p className="text-xs text-muted-foreground">
          Live feed of channel point redeems with who redeemed, what they redeemed, the cost, and the exact time it
          happened. Entries can be expanded for any attached messages or notes.
        </p>
      </div>
      <div className="mt-4 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        This shell is ready for integration with your channel point redeem events. Hook it to your backend so each
        redeem appears here in real time, and optionally link items into the Redeem Queue module.
      </div>
    </div>
  );
}
