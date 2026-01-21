import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Monitor, Moon, Sun } from "lucide-react";

type Theme = "system" | "light" | "dark";

export default function LaunchPadTopBar() {
  const { toast } = useToast();
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    let mounted = true;
    window.electronAPI?.requestTheme?.()
      .then((t) => {
        if (!mounted) return;
        if (t === "system" || t === "light" || t === "dark") setTheme(t);
      })
      .catch(() => {});
    window.electronAPI?.onThemeChanged?.((t) => {
      if (t === "system" || t === "light" || t === "dark") setTheme(t);
    });
    return () => {
      mounted = false;
    };
  }, []);

  async function apply(t: Theme) {
    setTheme(t);
    try {
      await window.electronAPI?.setTheme?.(t);
    } catch {
      // ignore
    }
  }

  async function openStreamDachi() {
    try {
      const res = await window.electronAPI?.openStreamDachi?.();
      if (!res?.ok) {
        toast({
          title: "StreamDachi not found",
          description: res?.error || "Set STREAMDACHI_PATH or create launchpad/streamdachi.path",
          variant: "destructive",
        });
        return;
      }
      toast({
        title: "Opening StreamDachi…",
        description: res?.via ? `Method: ${res.via}` : undefined,
      });
    } catch (e: any) {
      toast({
        title: "Couldn't open StreamDachi",
        description: e?.message ? String(e.message) : String(e),
        variant: "destructive",
      });
    }
  }

  const ThemeIcon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;

  return (
    <div className="sticky top-0 z-20 border-b bg-background/80 px-6 py-3 backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="gap-2"
            onClick={openStreamDachi}
            title="Return to StreamDachi"
          >
            <ArrowLeft className="h-4 w-4" />
            Return to StreamDachi
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={theme === "system" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => apply("system")}
            title="Theme: System"
          >
            <Monitor className="h-4 w-4" />
          </Button>
          <Button
            variant={theme === "light" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => apply("light")}
            title="Theme: Light"
          >
            <Sun className="h-4 w-4" />
          </Button>
          <Button
            variant={theme === "dark" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => apply("dark")}
            title="Theme: Dark"
          >
            <Moon className="h-4 w-4" />
          </Button>

          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground pl-2">
            <ThemeIcon className="h-3.5 w-3.5" />
            <span className="capitalize">{theme}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
