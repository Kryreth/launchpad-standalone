import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  MONITOR_MODULE_OPTIONS,
  MonitorModuleType,
  resolveModule,
} from "@/modules/module-map";

export type MonitorSlotId = "A" | "B" | "C" | "D";

export type MonitorLayoutMode =
  | "single"
  | "double-vertical"
  | "double-horizontal"
  | "triple-top"
  | "triple-bottom"
  | "triple-left"
  | "triple-right"
  | "quad";

export interface MonitorConfig {
  layoutMode: MonitorLayoutMode;
  slots: Record<MonitorSlotId, MonitorModuleType>;
}

interface MonitorLayoutProps {
  config: MonitorConfig;
  onChangeModule: (slot: MonitorSlotId, module: MonitorModuleType) => void;
}

const LAYOUT_SLOT_MAP: Record<MonitorLayoutMode, MonitorSlotId[]> = {
  single: ["A"],
  "double-vertical": ["A", "B"],
  "double-horizontal": ["A", "B"],
  "triple-top": ["A", "B", "C"],
  "triple-bottom": ["A", "B", "C"],
  "triple-left": ["A", "B", "C"],
  "triple-right": ["A", "B", "C"],
  quad: ["A", "B", "C", "D"],
};

const LAYOUT_GRID_CLASSES: Record<MonitorLayoutMode, string> = {
  single: "grid-cols-1 grid-rows-1 auto-rows-fr",
  "double-vertical": "grid-cols-1 grid-rows-2 auto-rows-fr",
  "double-horizontal": "grid-cols-1 md:grid-cols-2 md:grid-rows-1 auto-rows-fr",
  "triple-top": "grid-cols-1 md:grid-cols-2 md:grid-rows-2 auto-rows-fr",
  "triple-bottom": "grid-cols-1 md:grid-cols-2 md:grid-rows-2 auto-rows-fr",
  "triple-left": "grid-cols-1 md:grid-cols-[3fr_2fr] md:grid-rows-2 auto-rows-fr",
  "triple-right": "grid-cols-1 md:grid-cols-[2fr_3fr] md:grid-rows-2 auto-rows-fr",
  quad: "grid-cols-1 md:grid-cols-2 md:grid-rows-2 auto-rows-fr",
};

const LAYOUT_SLOT_CELL_CLASSES: Record<MonitorLayoutMode, Partial<Record<MonitorSlotId, string>>> = {
  single: {
    A: "row-span-1 col-span-1",
  },
  "double-vertical": {},
  "double-horizontal": {},
  "triple-top": {
    A: "md:col-span-2",
  },
  "triple-bottom": {
    A: "md:col-span-2 md:row-start-2",
    B: "md:col-start-1 md:row-start-1",
    C: "md:col-start-2 md:row-start-1",
  },
  "triple-left": {
    A: "md:col-start-1 md:row-start-1 md:row-span-2",
    B: "md:col-start-2 md:row-start-1",
    C: "md:col-start-2 md:row-start-2",
  },
  "triple-right": {
    A: "md:col-start-2 md:row-start-1 md:row-span-2",
    B: "md:col-start-1 md:row-start-1",
    C: "md:col-start-1 md:row-start-2",
  },
  quad: {},
};

export function MonitorLayout({ config, onChangeModule }: MonitorLayoutProps) {
  const { layoutMode, slots } = config;
  const activeSlots = LAYOUT_SLOT_MAP[layoutMode];
  const gridClass = LAYOUT_GRID_CLASSES[layoutMode];

  return (
    <div
      className={cn(
        "grid w-full h-full gap-4 items-stretch content-stretch overflow-auto pb-2",
        gridClass
      )}
    >
      {activeSlots.map((slotId) => {
        const moduleId = slots[slotId];
        const def = moduleId ? resolveModule(moduleId) : null;
        const cellClass = LAYOUT_SLOT_CELL_CLASSES[layoutMode]?.[slotId] ?? "";
        const ModuleComponent =
          def?.component ??
          (() => (
            <div className="text-[11px] text-muted-foreground">
              No module assigned to this module slot yet. Choose a module from the dropdown above.
            </div>
          ));

        return (
          <div key={slotId} className={cn("flex h-full min-h-[240px] flex-col", cellClass)}>
            <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-[10px] uppercase tracking-[0.18em] text-slate-500">
                Slot {slotId}
              </span>
              <Select
                value={moduleId}
                onValueChange={(value) =>
                  onChangeModule(slotId, value as MonitorModuleType)
                }
              >
                <SelectTrigger className="h-8 w-[190px] text-xs">
                  <SelectValue placeholder={def?.title ?? "Select a module"} />
                </SelectTrigger>
                <SelectContent>
                  {MONITOR_MODULE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.id} value={opt.id}>
                      {opt.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Card className="flex flex-1 min-h-0 flex-col">
              <CardContent className="flex-1 min-h-0 overflow-hidden pt-6">
                <ModuleComponent />
              </CardContent>
            </Card>
          </div>
        );
      })}
    </div>
  );
}