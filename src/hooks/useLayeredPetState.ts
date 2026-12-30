import { useMemo } from "react";

import { useAppSlice } from "./useAppStore";
import { useBaseState } from "./useBaseState";
import { useEmotionState } from "./useEmotionState";
import { useInteractionState } from "./useInteractionState";
import { useMotionState } from "./useMotionState";
import type { InteractionSoundKey } from "./usePetSounds";
import { composeLayers } from "../lib/petAnimation";
import type {
  AgentState,
  ComposedView,
  InputState,
  MotionState,
  PetLayers,
} from "../lib/petAnimation";
import type { InteractionHandlers } from "./useInteractionState";
import type { MotionHandlers } from "./useMotionState";
import type { CooldownStyle } from "../lib/appTypes";

export type UseLayeredPetStateResult = {
  layers: PetLayers;
  composed: ComposedView;
  bindInput: () => InteractionHandlers;
  bindMotion: () => MotionHandlers;
  notifyFailed: () => void;
  wasDraggingRecently: () => boolean;
};

export function useLayeredPetState(opts?: {
  onLongPress?: (origin: { x: number; y: number }) => void;
  onInteractionSound?: (kind: InteractionSoundKey) => void;
}): UseLayeredPetStateResult {
  const cooldownStyle: CooldownStyle = useAppSlice(
    (s) => s.appState?.petInteractions?.cooldownStyle ?? "normal",
  );

  const agent: AgentState = useMemo(() => ({ kind: "none" }), []);
  const interaction = useInteractionState({
    onLongPress: opts?.onLongPress,
    onInteractionSound: opts?.onInteractionSound,
    cooldownStyle,
  });
  const motion = useMotionState({
    onDragLand: () => interaction.notifyDragLand(),
  });
  const emotion = useEmotionState(agent, interaction.state as InputState);

  const lastActivityAtMs = Math.max(
    interaction.lastActivityAtMs,
    motion.lastActivityAtMs,
  );

  const base = useBaseState({ lastActivityAtMs });

  const layers: PetLayers = useMemo(
    () => ({
      base,
      agent,
      input: interaction.state as InputState,
      motion: motion.state as MotionState,
      emotion,
    }),
    [base, agent, interaction.state, motion.state, emotion],
  );

  const composed = useMemo(() => composeLayers(layers), [layers]);

  return {
    layers,
    composed,
    bindInput: () => interaction.handlers,
    bindMotion: () => motion.handlers,
    notifyFailed: interaction.notifyFailed,
    wasDraggingRecently: motion.wasDraggingRecently,
  };
}
