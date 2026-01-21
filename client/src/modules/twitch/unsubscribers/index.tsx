export default function UnsubscribersModule() {
  return (
    <div className="flex h-full flex-col justify-between text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">Unsubscribers</h3>
        <p className="text-xs text-muted-foreground">
          Tracks users who have let their subscription lapse or actively unsubscribed, with timestamps and
          optional notes pulled from your data.
        </p>
      </div>
      <div className="mt-4 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        Once integrated with your backend, this module can show trends over time and help you understand
        who is churning and when.
      </div>
    </div>
  );
}
