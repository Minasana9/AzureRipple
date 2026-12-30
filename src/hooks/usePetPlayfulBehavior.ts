import { useCallback, useEffect, useRef, useState } from "react";

import type { PetStateId } from "../lib/appTypes";
import type { ComposedView, EmotionOverlayId } from "../lib/petAnimation";
import {
  CLICK_INTERACTION_PRESETS,
  MANUAL_PREVIEW_DURATION_MS,
  RANDOM_IDLE_CONFIG,
} from "../lib/petPlayfulConfig";

export type PlayfulOverride = {
  bodySpriteRow: PetStateId;
  emotionOverlay: EmotionOverlayId | null;
  source: "idle-random" | "click" | "manual-preview";
};

export type UsePetPlayfulBehaviorOptions = {
  hasPet: boolean;
  agentActive: boolean;
  dragging: boolean;
  inputIdle: boolean;
  startupActive: boolean;
};

export type UsePetPlayfulBehaviorResult = {
  override: PlayfulOverride | null;
  bubbleText: string | null;
  triggerClickPreset: (mode?: "single" | "double") => void;
  previewAction: (stateId: PetStateId | "auto") => void;
  clearBubble: () => void;
};

function randomBetween(min: number, max: number): number {
  return Math.floor(min + Math.random() * Math.max(1, max - min));
}

export function usePetPlayfulBehavior(
  options: UsePetPlayfulBehaviorOptions,
): UsePetPlayfulBehaviorResult {
  const { hasPet, agentActive, dragging, inputIdle, startupActive } = options;
  const [override, setOverride] = useState<PlayfulOverride | null>(null);
  const [bubbleText, setBubbleText] = useState<string | null>(null);

  const activeTimerRef = useRef<number | null>(null);
  const idleScheduleTimerRef = useRef<number | null>(null);
  const lastClickPresetIndexRef = useRef<number>(-1);
  const lastIdleRowRef = useRef<PetStateId>("idle");
  const lastDoubleClickAtRef = useRef<number>(0);

  const clearActiveTimer = useCallback(() => {
    if (activeTimerRef.current !== null) {
      window.clearTimeout(activeTimerRef.current);
      activeTimerRef.current = null;
    }
  }, []);

  const clearIdleScheduleTimer = useCallback(() => {
    if (idleScheduleTimerRef.current !== null) {
      window.clearTimeout(idleScheduleTimerRef.current);
      idleScheduleTimerRef.current = null;
    }
  }, []);

  const clearAll = useCallback(() => {
    clearActiveTimer();
    setOverride(null);
    setBubbleText(null);
  }, [clearActiveTimer]);

  const clearBubble = useCallback(() => {
    setBubbleText(null);
  }, []);

  // Real Agent activity takes precedence over all playful overrides.
  // Dragging clears transient idle/click overrides and bubbles, but preserves
  // an explicit right-click manual-preview action so the user can drag the pet
  // around while keeping the chosen pose/action.
  useEffect(() => {
    if (agentActive || !hasPet) {
      clearIdleScheduleTimer();
      clearAll();
      return;
    }
    if (dragging) {
      clearIdleScheduleTimer();
      setBubbleText(null);
      setOverride((current) => {
        if (current?.source === "manual-preview") {
          return current;
        }
        clearActiveTimer();
        return null;
      });
      return;
    }
    if (startupActive) {
      clearIdleScheduleTimer();
    }
  }, [agentActive, clearActiveTimer, clearAll, clearIdleScheduleTimer, dragging, hasPet, startupActive]);

  // Random idle action scheduler: plays rows 1, 3, 4, 5, 7, 8, 9 periodically
  // when the pet is calmly idling without an active Agent.
  useEffect(() => {
    clearIdleScheduleTimer();

    if (!hasPet || agentActive || dragging || startupActive || !inputIdle) {
      return;
    }
    if (override !== null) {
      return;
    }

    const delayMs = randomBetween(
      RANDOM_IDLE_CONFIG.intervalMinMs,
      RANDOM_IDLE_CONFIG.intervalMaxMs,
    );

    idleScheduleTimerRef.current = window.setTimeout(() => {
      idleScheduleTimerRef.current = null;
      if (document.visibilityState === "hidden") {
        return;
      }

      const pool = RANDOM_IDLE_CONFIG.rows.filter(
        (row) => row !== lastIdleRowRef.current,
      );
      const candidates = pool.length > 0 ? pool : RANDOM_IDLE_CONFIG.rows;
      const nextRow = candidates[Math.floor(Math.random() * candidates.length)];
      lastIdleRowRef.current = nextRow;

      const durationMs = randomBetween(
        RANDOM_IDLE_CONFIG.durationMinMs,
        RANDOM_IDLE_CONFIG.durationMaxMs,
      );

      clearActiveTimer();
      setOverride({
        bodySpriteRow: nextRow,
        emotionOverlay: null,
        source: "idle-random",
      });
      activeTimerRef.current = window.setTimeout(() => {
        activeTimerRef.current = null;
        setOverride((current) =>
          current?.source === "idle-random" ? null : current,
        );
      }, durationMs);
    }, delayMs);

    return clearIdleScheduleTimer;
  }, [
    agentActive,
    clearActiveTimer,
    clearIdleScheduleTimer,
    dragging,
    hasPet,
    inputIdle,
    override,
    startupActive,
  ]);

  useEffect(() => {
    return () => {
      clearActiveTimer();
      clearIdleScheduleTimer();
    };
  }, [clearActiveTimer, clearIdleScheduleTimer]);

  const triggerClickPreset = useCallback(
    (mode: "single" | "double" = "single") => {
      if (!hasPet || agentActive || dragging || CLICK_INTERACTION_PRESETS.length === 0) {
        return;
      }

      if (mode === "double") {
        const now = Date.now();
        if (now - lastDoubleClickAtRef.current < 250) {
          return;
        }
        lastDoubleClickAtRef.current = now;
      }

      const total = CLICK_INTERACTION_PRESETS.length;
      let nextIndex: number;
      if (mode === "double" && total > 1) {
        // Double-click picks a random different preset for extra surprise.
        const pool = Array.from({ length: total }, (_, idx) => idx).filter(
          (idx) => idx !== lastClickPresetIndexRef.current,
        );
        nextIndex = pool[Math.floor(Math.random() * pool.length)];
      } else {
        // Single/consecutive clicks cycle smoothly through all presets.
        nextIndex = (lastClickPresetIndexRef.current + 1) % total;
      }
      lastClickPresetIndexRef.current = nextIndex;
      const preset = CLICK_INTERACTION_PRESETS[nextIndex];

      clearIdleScheduleTimer();
      clearActiveTimer();
      setOverride({
        bodySpriteRow: preset.spriteRow,
        emotionOverlay: preset.emotion,
        source: "click",
      });
      setBubbleText(preset.bubble);

      activeTimerRef.current = window.setTimeout(() => {
        activeTimerRef.current = null;
        setOverride((current) => (current?.source === "click" ? null : current));
        setBubbleText(null);
      }, preset.durationMs);
    },
    [agentActive, clearActiveTimer, clearIdleScheduleTimer, dragging, hasPet],
  );

  const previewAction = useCallback(
    (stateId: PetStateId | "auto") => {
      clearIdleScheduleTimer();
      clearActiveTimer();
      setBubbleText(null);

      if (stateId === "auto") {
        setOverride(null);
        return;
      }

      setOverride({
        bodySpriteRow: stateId,
        emotionOverlay: null,
        source: "manual-preview",
      });
      activeTimerRef.current = window.setTimeout(() => {
        activeTimerRef.current = null;
        setOverride((current) =>
          current?.source === "manual-preview" ? null : current,
        );
      }, MANUAL_PREVIEW_DURATION_MS);
    },
    [clearActiveTimer, clearIdleScheduleTimer],
  );

  return {
    override,
    bubbleText,
    triggerClickPreset,
    previewAction,
    clearBubble,
  };
}

export function applyPlayfulOverride(
  composed: ComposedView,
  agentActive: boolean,
  override: PlayfulOverride | null,
): ComposedView {
  if (!override || agentActive) {
    return composed;
  }
  if (override.source === "manual-preview") {
    return {
      bodySpriteRow: override.bodySpriteRow,
      emotionOverlay: override.emotionOverlay,
      dragging: composed.dragging,
    };
  }
  if (composed.dragging) {
    return composed;
  }
  return {
    bodySpriteRow: override.bodySpriteRow,
    emotionOverlay: override.emotionOverlay,
    dragging: false,
  };
}
