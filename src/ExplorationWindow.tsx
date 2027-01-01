import { useState } from "react";
import { useAppState, useSelectedPet } from "./hooks/useAppStore";
import { useExplorationStage } from "./hooks/useDesktopExploration";
import { petWindowScaleFromSize } from "./lib/petWindowUi";

export function ExplorationWindow() {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const pet = useSelectedPet();
  const state = useAppState();
  useExplorationStage(canvas, pet, (pet?.frameHeight ?? 208) * petWindowScaleFromSize(state?.petWindowSize));
  return <canvas ref={setCanvas} style={{ position: "absolute", inset: "0 auto auto 0" }} aria-hidden="true" />;
}
