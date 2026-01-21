export default function RaidSummaryModule() {
  return (
    <div className="flex h-full flex-col gap-3 text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">Raid Summary</h3>
        <p className="text-xs text-muted-foreground">
          Tracks who has raided you and who you&apos;ve raided, including viewer counts, games played on both sides,
          and exact raid times. Channel names are clickable to open their Twitch pages.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs text-muted-foreground">
        <div className="rounded-md border border-dashed border-border p-3">
          <h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wide">
            Raids into you
          </h4>
          <p>
            When wired to your backend, this panel lists inbound raids with viewer count, game they were playing, and
            when the raid occurred.
          </p>
        </div>
        <div className="rounded-md border border-dashed border-border p-3">
          <h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wide">
            Raids you&apos;ve sent
          </h4>
          <p>
            This panel will show channels you&apos;ve raided, how many viewers you sent, what you were streaming, and
            timestamps for each outbound raid.
          </p>
        </div>
      </div>

      <div className="mt-auto rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        <p className="mb-2 font-medium text-[11px] uppercase tracking-wide">
          Raid search / Raid now
        </p>
        <p>
          The final version of this module can expose a &quot;Raid Now&quot; search bar so you can search among
          friends or categories, pick a target, and trigger a raid directly from this monitor slot.
        </p>
      </div>
    </div>
  );
}
