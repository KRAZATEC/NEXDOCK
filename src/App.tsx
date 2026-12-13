import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { useDockStore } from "./stores/useDockStore";
import { DockBar } from "./components/dock/DockBar";
import { QuickLauncher } from "./components/launcher/QuickLauncher";
import { WorkspacePanel } from "./components/shared/WorkspacePanel";
import { applyThemeToDocument } from "./utils/themes";
import { DEFAULT_SETTINGS } from "./stores/useDockStore";

function getWindowMode(): "main" | "launcher" | "panel" {
  const params = new URLSearchParams(window.location.search);
  const w = params.get("window");
  if (w === "launcher") return "launcher";
  if (w === "panel") return "panel";
  return "main";
}

export function App() {
  const { initialize, initialized } = useDockStore();
  const mode = getWindowMode();

  useEffect(() => {
    initialize();

    // Cross-window settings synchronization
    const unlisten = listen<[string, string]>("settings:changed", (event) => {
      const [key, value] = event.payload;
      if (key === "dock_settings") {
        try {
          const parsed = { ...DEFAULT_SETTINGS, ...JSON.parse(value) };
          applyThemeToDocument(parsed.theme, parsed.accentColor);
          useDockStore.setState({ settings: parsed });
          useDockStore.getState().refreshWidgets(parsed.activeProfileId);
        } catch {
          // ignore malformed event
        }
      }
    });

    return () => {
      unlisten.then((fn) => fn());
    };
  }, [initialize]);

  if (!initialized) {
    return null;
  }

  if (mode === "launcher") {
    return <QuickLauncher />;
  }

  if (mode === "panel") {
    return <WorkspacePanel />;
  }

  return <DockBar />;
}

export default App;
