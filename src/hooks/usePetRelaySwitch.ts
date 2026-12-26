import { invoke } from "@tauri-apps/api/core";
import { useCallback, useEffect, useRef, useState } from "react";

import { selectPet } from "../lib/appCommands";
import type { PetSummary } from "../lib/appTypes";
import type { ComposedView } from "../lib/petAnimation";
import type { AgentSoundKey, InteractionSoundKey } from "./usePetSounds";

const AUTO_ROTATE_INTERVAL_MS = 10 * 60 * 1_000;
const EXIT_DURATION_MS = 1_350;
const ENTER_DURATION_MS = 1_650;
const ARRIVE_DURATION_MS = 1_200;

type RelayPhase = "idle" | "exiting" | "entering" | "arriving";

type PetExitAnimationResult = {
  completed: boolean;
  originX: number | null;
  originY: number | null;
};

export type UsePetRelaySwitchOptions = {
  autoRotateEnabled: boolean;
  pets: PetSummary[];
  currentPetId: string | null;
  canAutoRotate: boolean;
  onInteractionSound: (kind: InteractionSoundKey) => void;
  onAgentSound: (kind: AgentSoundKey) => void;
};

export type UsePetRelaySwitchResult = {
  composedOverride: ComposedView | null;
  hideMessages: boolean;
  isRelaying: boolean;
  switchPetWithRelay: (pet: PetSummary) => Promise<void>;
};

const EXITING_VIEW: ComposedView = {
  bodySpriteRow: "running-right",
  emotionOverlay: null,
  dragging: false,
};

const ENTERING_VIEW: ComposedView = {
  bodySpriteRow: "running-left",
  emotionOverlay: null,
  dragging: false,
};

const ARRIVING_VIEW: ComposedView = {
  bodySpriteRow: "waiting",
  emotionOverlay: "heart",
  dragging: false,
};

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function usePetRelaySwitch(
  options: UsePetRelaySwitchOptions,
): UsePetRelaySwitchResult {
  const {
    autoRotateEnabled,
    pets,
    currentPetId,
    canAutoRotate,
    onInteractionSound,
    onAgentSound,
  } = options;

  const [phase, setPhase] = useState<RelayPhase>("idle");
  const relayingRef = useRef(false);
  const arriveTimerRef = useRef<number | null>(null);

  const petsRef = useRef(pets);
  const currentPetIdRef = useRef(currentPetId);
  const canAutoRotateRef = useRef(canAutoRotate);
  const onInteractionSoundRef = useRef(onInteractionSound);
  const onAgentSoundRef = useRef(onAgentSound);

  useEffect(() => {
    petsRef.current = pets;
  }, [pets]);
  useEffect(() => {
    currentPetIdRef.current = currentPetId;
  }, [currentPetId]);
  useEffect(() => {
    canAutoRotateRef.current = canAutoRotate;
  }, [canAutoRotate]);
  useEffect(() => {
    onInteractionSoundRef.current = onInteractionSound;
  }, [onInteractionSound]);
  useEffect(() => {
    onAgentSoundRef.current = onAgentSound;
  }, [onAgentSound]);

  const clearArriveTimer = useCallback(() => {
    if (arriveTimerRef.current !== null) {
      window.clearTimeout(arriveTimerRef.current);
      arriveTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearArriveTimer, [clearArriveTimer]);

  const switchPetWithRelay = useCallback(
    async (targetPet: PetSummary) => {
      if (relayingRef.current) return;
      if (targetPet.id === currentPetIdRef.current) return;

      if (prefersReducedMotion()) {
        await selectPet(targetPet);
        return;
      }

      relayingRef.current = true;
      clearArriveTimer();

      try {
        // Phase 1: Current pet runs off to the right edge of the screen.
        setPhase("exiting");
        let originX: number | null = null;
        let originY: number | null = null;
        try {
          const exitResult = await invoke<PetExitAnimationResult>(
            "run_pet_exit_window_animation",
            { durationMs: EXIT_DURATION_MS },
          );
          originX = exitResult.originX;
          originY = exitResult.originY;
          if (!exitResult.completed) {
            await selectPet(targetPet);
            setPhase("idle");
            relayingRef.current = false;
            return;
          }
        } catch {
          await selectPet(targetPet);
          setPhase("idle");
          relayingRef.current = false;
          return;
        }

        // Phase 2: Swap to the new pet while off-screen.
        await selectPet(targetPet);

        // Phase 3: New pet runs in from the right edge (same animation as startup).
        setPhase("entering");
        onAgentSoundRef.current("celebrating");
        try {
          await invoke<boolean>("run_pet_enter_window_animation", {
            durationMs: ENTER_DURATION_MS,
            targetX: originX,
            targetY: originY,
          });
        } catch {
          setPhase("idle");
          relayingRef.current = false;
          return;
        }

        // Phase 4: Cute arrival heart pause before settling to idle.
        setPhase("arriving");
        onInteractionSoundRef.current("pettedSlow");
        arriveTimerRef.current = window.setTimeout(() => {
          arriveTimerRef.current = null;
          setPhase("idle");
          relayingRef.current = false;
        }, ARRIVE_DURATION_MS);
      } catch {
        setPhase("idle");
        relayingRef.current = false;
      }
    },
    [clearArriveTimer],
  );

  // Every 10 minutes, if enabled and >= 2 pets exist, pick another random pet
  // and run the exit -> enter relay animation.
  useEffect(() => {
    if (!autoRotateEnabled || pets.length < 2) {
      return;
    }

    const timerId = window.setInterval(() => {
      if (
        relayingRef.current ||
        !canAutoRotateRef.current ||
        document.visibilityState === "hidden"
      ) {
        return;
      }
      const list = petsRef.current;
      const curId = currentPetIdRef.current;
      const candidates = list.filter((pet) => pet.id !== curId);
      if (candidates.length === 0) return;

      const nextPet = candidates[Math.floor(Math.random() * candidates.length)];
      void switchPetWithRelay(nextPet);
    }, AUTO_ROTATE_INTERVAL_MS);

    return () => window.clearInterval(timerId);
  }, [autoRotateEnabled, pets.length, switchPetWithRelay]);

  const composedOverride =
    phase === "exiting"
      ? EXITING_VIEW
      : phase === "entering"
        ? ENTERING_VIEW
        : phase === "arriving"
          ? ARRIVING_VIEW
          : null;

  return {
    composedOverride,
    hideMessages: phase !== "idle",
    isRelaying: phase !== "idle",
    switchPetWithRelay,
  };
}
