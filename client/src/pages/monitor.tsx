import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  MonitorLayout,
  type MonitorConfig,
  type MonitorLayoutMode,
  type MonitorSlotId,
} from "@/components/monitor-modules";

const DEFAULT_CONFIG: MonitorConfig = {
  layoutMode: "quad",
  slots: {
    A: "recent_activity",
    B: "followers_list",
    C: "ai_quick_settings",
    D: "clip_it_now",
  },
};

const LAYOUT_OPTIONS: { value: MonitorLayoutMode; label: string; description: string }[] = [
  {
    value: "single",
    label: "Single focus",
    description: "One large module, full-width.",
  },
  {
    value: "double-vertical",
    label: "Double – stacked",
    description: "Two modules stacked vertically.",
  },
  {
    value: "double-horizontal",
    label: "Double – side by side",
    description: "Two modules split left / right.",
  },
  {
    value: "triple-top",
    label: "Triple – focus top",
    description: "Large module on top, two smaller below.",
  },
  {
    value: "triple-bottom",
    label: "Triple – focus bottom",
    description: "Two small modules on top, large one below.",
  },
  {
    value: "triple-left",
    label: "Triple – focus left",
    description: "Tall module on the left, two stacked modules on the right.",
  },
  {
    value: "triple-right",
    label: "Triple – focus right",
    description: "Two stacked modules on the left, tall module on the right.",
  },
  {
    value: "quad",
    label: "Quad grid",
    description: "Four modules in a security-wall style grid.",
  },
];

export default function Monitor() {
  const [config, setConfig] = useState<MonitorConfig>(DEFAULT_CONFIG);

  const handleChangeModule = (slot: MonitorSlotId, module: any) => {
    setConfig((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [slot]: module,
      },
    }));
  };

  const handleLayoutChange = (mode: MonitorLayoutMode) => {
    setConfig((prev) => ({
      ...prev,
      layoutMode: mode,
    }));
  };

  return (
    <div className="flex h-full flex-col gap-4 p-4 lg:p-6">
      <Card className="border bg-background/60 backdrop-blur">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold">Monitor</CardTitle>
            <CardDescription className="text-xs">
              Security-wall style monitor with up to four live modules. Use the layout selector to choose between
              single, double, triple, or quad feeds, then assign modules per slot using the dropdowns in each tile.
            </CardDescription>
          </div>
          <div className="flex flex-col items-start gap-1 md:items-end">
            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Layout
            </span>
            <Select
              value={config.layoutMode}
              onValueChange={(value) => handleLayoutChange(value as MonitorLayoutMode)}
            >
              <SelectTrigger className="h-8 w-[220px] text-xs">
                <SelectValue placeholder="Select layout" />
              </SelectTrigger>
              <SelectContent>
                {LAYOUT_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="text-xs">
                    <div className="flex flex-col">
                      <span>{opt.label}</span>
                      <span className="text-[10px] text-muted-foreground">{opt.description}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
      </Card>

      <div className="flex-1 min-h-0">
        <MonitorLayout config={config} onChangeModule={handleChangeModule} />
      </div>
    </div>
  );
}
