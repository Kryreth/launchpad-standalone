export default function ClipItNowModule() {
  return (
    <div className="flex h-full flex-col justify-between text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">Clip It Now</h3>
        <p className="text-xs text-muted-foreground">
          Trigger instant clips from your live Twitch broadcast and preview them directly
          in this module once the backend endpoint is wired.
        </p>
      </div>
      <div className="mt-4 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        Backend wiring for Clip It Now is pending, but the module slot and UI shell are ready.
      </div>
    </div>
  );
}
