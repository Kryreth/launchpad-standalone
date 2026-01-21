export default function UnfollowersModule() {
  return (
    <div className="flex h-full flex-col justify-between text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">Unfollowers</h3>
        <p className="text-xs text-muted-foreground">
          Lists viewers who have unfollowed, along with when they left. This is separate from the normal
          followers list so you can review departures without cluttering your main view.
        </p>
      </div>
      <div className="mt-4 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        When wired up, this module can show the last seen date, unfollow timestamp, and quick links out to
        profiles for deeper review.
      </div>
    </div>
  );
}
