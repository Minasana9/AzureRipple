import { ExplorationWindow } from "./ExplorationWindow";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";

import { ContextMenuWindow } from "./ContextMenuWindow";
import { useBootstrapAppStore } from "./hooks/useAppStore";
import { ParadeWindow } from "./ParadeWindow";
import { PetWindow } from "./PetWindow";
import { SettingsWindow } from "./SettingsWindow";
import { UpdatePromptWindow } from "./UpdatePromptWindow";

function MainApp({ label }: { label: string }) {
  useBootstrapAppStore();

  if (label === "exploration") return <ExplorationWindow />;
  if (label === "parade") return <ParadeWindow />;

  if (label === "settings") {
    return <SettingsWindow />;
  }

  if (label === "update-prompt") {
    return <UpdatePromptWindow />;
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
