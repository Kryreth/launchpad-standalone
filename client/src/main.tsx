import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

declare global {
  interface Window {
    electronAPI?: {
      onThemeChanged: (
        callback: (theme: "system" | "light" | "dark") => void
      ) => void;
      requestTheme: () => Promise<"system" | "light" | "dark">;
      setTheme?: (theme: "system" | "light" | "dark") => Promise<"system" | "light" | "dark">;
      openStreamDachi?: () => Promise<{ ok: boolean; via?: string; error?: string }>;
      notifyReady?: () => void;
    };
  }
}

function applyTheme(theme: "system" | "light" | "dark") {
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches;

  let effectiveTheme: "light" | "dark" = "dark";

  if (theme === "system") {
    effectiveTheme = prefersDark ? "dark" : "light";
  } else {
    effectiveTheme = theme;
  }

  if (effectiveTheme === "dark") {
    document.body.classList.add("dark");
  } else {
    document.body.classList.remove("dark");
  }
}

function Root() {
  useEffect(() => {
    // Initial theme
    if (window.electronAPI?.requestTheme) {
      window.electronAPI
        .requestTheme()
        .then((theme) => {
          applyTheme(theme);
        })
        .catch(() => {
          applyTheme("dark");
        });
    } else {
      // Browser-only mode (no Electron)
      applyTheme("dark");
    }

    // Subscribe to theme changes from Electron menu
    window.electronAPI?.onThemeChanged?.((theme) => {
      applyTheme(theme);
    });

    // Signal Electron that the UI mounted (so splash can close).
    try {
      requestAnimationFrame(() => window.electronAPI?.notifyReady?.());
    } catch {
      // ignore
    }

  }, []);

  return <App />;
}

const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  root.render(<Root />);
}
