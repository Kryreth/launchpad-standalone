export default function VipMembersModule() {
  return (
    <div className="flex h-full flex-col justify-between text-sm">
      <div className="space-y-1">
        <h3 className="font-medium">StreamDachi MIP Members</h3>
        <p className="text-xs text-muted-foreground">
          Compact view of your StreamDachi MIP members, ideal for keeping an eye on who&apos;s currently flagged as a
          MIP without opening the full MIP management page.
        </p>
      </div>
      <div className="mt-4 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
        The final version can list MIP usernames, notes, and badges, with actions to jump into the full MIP
        management interface. Wire this module to your existing MIP database or Twitch roles.
      </div>
    </div>
  );
}
