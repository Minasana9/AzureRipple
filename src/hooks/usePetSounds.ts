import { convertFileSrc } from "@tauri-apps/api/core";
import { useCallback, useEffect, useRef } from "react";

import type {
  PetAgentSounds,
  PetInteractionSounds,
  PetSounds,
  PetStateId,
  PetUiSounds,
} from "../lib/appTypes";
import { azurerippleDevLog } from "../lib/devLogger";
import { getPetActionConfig } from "../lib/petActionConfigs";
import type { PetCustomSoundSlotKey } from "../lib/petCustomSoundSlots";
import type { PetCustomSoundProfile } from "./usePetCustomSounds";

export type UiSoundKey = keyof PetUiSounds;
export type InteractionSoundKey = keyof PetInteractionSounds;
export type AgentSoundKey = keyof PetAgentSounds;

// Tier 1 (soft UI micro-sounds): gentle 24%-28% volume, original pitch, tiny chatter guard
const UI_SOUND_DEBOUNCE_MS = 70;
const UI_SOUND_VOLUME: Record<UiSoundKey, number> = {
  tap: 0.26,
  copy: 0.26,
  paste: 0.26,
  muteToggle: 0.24,
  fileShelf: 0.26,
};

// Tier 2 (character plush voices): 1.5s global cooldown to prevent overlapping chatter
const VOICE_COOLDOWN_MS = 1500;
const VOICE_VOLUME = 0.62;

export function agentSoundKeyForPetState(state: PetStateId): AgentSoundKey | null {
  switch (state) {
    case "jumping":
    case "thinking":
      return "thinking";
    case "running":
      return "editing";
    case "review":
      return "inspecting";
    case "waiting":
      return "awaitingApproval";
    case "waving":
      return "celebrating";
    case "failed":
      return "failed";
    case "idle":
    case "running-left":
    case "running-right":
      return null;
  }
}

type PitchableAudio = HTMLAudioElement & {
  preservesPitch?: boolean;
  mozPreservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
};

function sampleMemberVoiceRate(petSlug?: string | null): number {
  const { min, max } = getPetActionConfig(petSlug).voicePitch;
  const base = min + Math.random() * (max - min);
  const jitter = (Math.random() - 0.5) * 0.03;
  return Math.max(0.88, Math.min(1.12, base + jitter));
}

export function usePetSounds({
  enabled,
  sounds,
  petSlug,
  customProfile,
}: {
  enabled: boolean;
  sounds?: PetSounds;
  petSlug?: string | null;
  customProfile?: PetCustomSoundProfile | null;
}) {
  const soundCacheRef = useRef(new Map<string, PitchableAudio>());
  const lastUiSoundAtRef = useRef(0);
  const lastVoiceAtRef = useRef(0);
  const petSlugRef = useRef(petSlug);
  petSlugRef.current = petSlug;
  const customProfileRef = useRef(customProfile);
  customProfileRef.current = customProfile;

  const stopAllSounds = useCallback(() => {
    for (const sound of soundCacheRef.current.values()) {
      sound.pause();
      sound.currentTime = 0;
    }
  }, []);

  const resolveCustomSlot = useCallback((slotKey?: PetCustomSoundSlotKey) => {
    if (!slotKey) return null;
    const profile = customProfileRef.current;
    if (!profile?.enabled) return null;
    const slot = profile.slots?.[slotKey];
    if (!slot?.filePath) return null;
    return slot;
  }, []);

  const playUrl = useCallback(
    (
      fallbackPath: string | undefined,
      options: {
        tier: "ui" | "voice";
        volume: number;
        slotKey?: PetCustomSoundSlotKey;
      },
    ) => {
      if (!enabled) {
        return;
      }

      const customSlot = resolveCustomSlot(options.slotKey);
      const effectivePath = customSlot?.filePath ?? fallbackPath;
      if (!effectivePath) {
        return;
      }

      const now = Date.now();
      if (options.tier === "ui") {
        if (now - lastUiSoundAtRef.current < UI_SOUND_DEBOUNCE_MS) {
          return;
        }
        lastUiSoundAtRef.current = now;
      } else {
        if (now - lastVoiceAtRef.current < VOICE_COOLDOWN_MS) {
          return;
        }
        lastVoiceAtRef.current = now;
      }

      const url = convertFileSrc(effectivePath);
      let sound = soundCacheRef.current.get(url);
      if (!sound) {
        sound = new Audio(url) as PitchableAudio;
        sound.preload = "auto";
        soundCacheRef.current.set(url, sound);
      }

      const targetVol = customSlot
        ? Math.max(0, Math.min(1, customSlot.volume / 100))
        : Math.max(0, Math.min(1, options.volume));
      sound.volume = targetVol;

      // Custom user audio plays at its natural speed (1.0); built-in character voices get member pitch
      if (options.tier === "voice" && !customSlot) {
        sound.preservesPitch = false;
        sound.mozPreservesPitch = false;
        sound.webkitPreservesPitch = false;
        sound.playbackRate = sampleMemberVoiceRate(petSlugRef.current);
      } else {
        sound.preservesPitch = true;
        sound.mozPreservesPitch = true;
        sound.webkitPreservesPitch = true;
        sound.playbackRate = 1;
      }

      sound.currentTime = 0;
      try {
        void sound.play().catch((error: unknown) => {
          azurerippleDevLog("frontend.pet-sound.play-failed", {
            message: error instanceof Error ? error.message : String(error),
            url,
          });
          // Seamless fallback to built-in default if a custom file fails to play
          if (customSlot && fallbackPath && fallbackPath !== effectivePath) {
            const fbUrl = convertFileSrc(fallbackPath);
            const fbAudio = new Audio(fbUrl);
            fbAudio.volume = Math.max(0, Math.min(1, options.volume));
            void fbAudio.play().catch(() => undefined);
          }
        });
      } catch (error) {
        azurerippleDevLog("frontend.pet-sound.play-failed", {
          message: error instanceof Error ? error.message : String(error),
          url,
        });
      }
    },
    [enabled, resolveCustomSlot],
  );

  const playUiSound = useCallback(
    (kind: UiSoundKey) => {
      const slotMap: Record<UiSoundKey, PetCustomSoundSlotKey> = {
        tap: "click",
        copy: "copy",
        paste: "paste",
        muteToggle: "muteToggle",
        fileShelf: "fileShelf",
      };
      const path =
        sounds?.uiSounds?.[kind] ??
        sounds?.uiSounds?.tap ??
        sounds?.interactionSounds?.click;
      playUrl(path, {
        tier: "ui",
        volume: UI_SOUND_VOLUME[kind],
        slotKey: slotMap[kind],
      });
    },
    [playUrl, sounds],
  );

  const playInteractionSound = useCallback(
    (kind: InteractionSoundKey) => {
      if (kind === "click") {
        playUiSound("tap");
        return;
      }
      const slotMap: Partial<Record<InteractionSoundKey, PetCustomSoundSlotKey>> = {
        doubleClick: "rapidPoke",
        petted: "petting",
        pettedSlow: "petting",
        dragLand: "dragLand",
      };
      playUrl(sounds?.interactionSounds?.[kind], {
        tier: "voice",
        volume: VOICE_VOLUME,
        slotKey: slotMap[kind],
      });
    },
    [playUiSound, playUrl, sounds],
  );

  const playAgentSound = useCallback(
    (kind: AgentSoundKey, slotOverride?: PetCustomSoundSlotKey) => {
      const defaultSlotMap: Partial<Record<AgentSoundKey, PetCustomSoundSlotKey>> = {
        celebrating: "spawn",
        thinking: "sleep",
        inspecting: "fullscreenHide",
      };
      playUrl(sounds?.agentSounds?.[kind], {
        tier: "voice",
        volume: VOICE_VOLUME,
        slotKey: slotOverride ?? defaultSlotMap[kind],
      });
    },
    [playUrl, sounds],
  );

  const playRapidPokeEasterEgg = useCallback(() => {
    const candidates = [
      sounds?.agentSounds?.inspecting,
      sounds?.interactionSounds?.doubleClick,
    ].filter((p): p is string => Boolean(p));
    const chosen =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : undefined;
    playUrl(chosen, {
      tier: "voice",
      volume: VOICE_VOLUME * 0.92,
      slotKey: "rapidPoke",
    });
  }, [playUrl, sounds]);

  // Optional user-imported custom sound for Bongo typing mode (silent by default if unset)
  const playTypingCustomSound = useCallback(() => {
    playUrl(undefined, {
      tier: "ui",
      volume: 0.35,
      slotKey: "typing",
    });
  }, [playUrl]);

  useEffect(() => {
    stopAllSounds();
    soundCacheRef.current.clear();
  }, [enabled, sounds, stopAllSounds]);

  useEffect(() => {
    return () => {
      stopAllSounds();
      soundCacheRef.current.clear();
    };
  }, [stopAllSounds]);

  return {
    playUiSound,
    playInteractionSound,
    playAgentSound,
    playRapidPokeEasterEgg,
    playTypingCustomSound,
    stopAllSounds,
  };
}
