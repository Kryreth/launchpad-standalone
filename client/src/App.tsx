import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "./components/ui/toaster";
import ToolsLaunchPad from "./pages/tools-launchpad";

/**
 * LaunchPad Standalone UI
 * - Single page app (LaunchPad)
 * - Stream.io-like layout (header + toolbar + grid + footer)
 */
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      {/* Use w-full instead of w-screen to prevent horizontal overflow (100vw includes scrollbar width) */}
      <div className="min-h-screen w-full bg-background text-foreground">
        <ToolsLaunchPad />
      </div>
      <Toaster />
    </QueryClientProvider>
  );
}
