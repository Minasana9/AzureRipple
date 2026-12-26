import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";

import { ContextMenuWindow } from "./ContextMenuWindow";
import { useBootstrapAppStore } from "./hooks/useAppStore";
import { PetWindow } from "./PetWindow";
import { SettingsWindow } from "./SettingsWindow";

function MainApp({ label }: { label: string }) {
  useBootstrapAppStore();

  if (label === "settings") {
    return <SettingsWindow />;
  }

  return <PetWindow />;
}

export function App() {
  const label = getCurrentWebviewWindow().label;

  if (label === "context-menu") {
    return <ContextMenuWindow />;
  }

  return <MainApp label={label} />;
}
