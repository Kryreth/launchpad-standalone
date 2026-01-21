export default function PollsModule() {
  return (
    <div className="flex h-full flex-col gap-3 text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">Polls</h3>
        <p className="text-xs text-muted-foreground">
          Create, monitor, and close live Twitch polls. See vote counts update in real time and quickly switch
          between grid and bar-graph style summaries.
        </p>
      </div>

      <div className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        <p className="mb-1 font-medium">Current poll (placeholder)</p>
        <p>
          Once connected, this area can show the active poll question with each option, total votes, and percentages.
          You can reuse this shell to render either a compact table or a simple bar visualization.
        </p>
      </div>

      <div className="mt-auto rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        <p>
          Hook this module into your Twitch poll endpoints to manage the full lifecycle: create a poll, edit it while
          it&apos;s open, and close it when you&apos;re done. Historical polls can be summarized here later if
          desired.
        </p>
      </div>
    </div>
  );
}
