export default function NewSubscribersModule() {
  return (
    <div className="flex h-full flex-col justify-between text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">New Subscribers</h3>
        <p className="text-xs text-muted-foreground">
          Focused view of new subs and resubs as they come in, separate from the general subscribers module.
          Ideal for tracking who just joined or renewed during a stream.
        </p>
      </div>
      <div className="mt-4 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        Hook this into your Twitch subscription events so each new sub appears here with tier, months, and
        any attached message.
      </div>
    </div>
  );
}
