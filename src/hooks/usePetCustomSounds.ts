import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useState } from "react";

export type PetCustomSoundSlotConfig = {
  filePath: string;
  fileName: string;
  volume: number;
};

export type PetCustomSoundProfile = {
  enabled: boolean;
  slots: Record<string, PetCustomSoundSlotConfig>;
};

export type AllPetCustomSounds = Record<string, PetCustomSoundProfile>;

const CUSTOM_SOUNDS_CHANGED_EVENT = "twicepal-custom-sounds-changed";

function hasTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function toErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function usePetCustomSounds() {
  const [profiles, setProfiles] = useState<AllPetCustomSounds>({});
  const [busySlot, setBusySlot] = useState<string | null>(null);

  useEffect(() => {
    if (!hasTauriRuntime()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;

    void invoke<AllPetCustomSounds>("get_all_pet_custom_sounds")
      .then((next) => {
        if (!disposed && next) {
          setProfiles(next);
        }
      })
      .catch(() => undefined);

    void listen<AllPetCustomSounds>(CUSTOM_SOUNDS_CHANGED_EVENT, (event) => {
      if (!disposed && event.payload) {
        setProfiles(event.payload);
      }
    }).then((cleanup) => {
      if (disposed) cleanup();
      else unlisten = cleanup;
    });

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const setEnabled = useCallback(async (petId: string, enabled: boolean) => {
    if (!hasTauriRuntime()) return { errorMessage: null };
    try {
      const next = await invoke<AllPetCustomSounds>(
        "set_pet_custom_sounds_enabled",
        { petId, enabled },
      );
      setProfiles(next);
      return { errorMessage: null };
    } catch (error) {
      return { errorMessage: toErrorMessage(error) };
    }
  }, []);

  const pickAndImportSlot = useCallback(async (petId: string, slot: string) => {
    if (!hasTauriRuntime()) return { imported: false, errorMessage: null };
    setBusySlot(slot);
    try {
      const next = await invoke<AllPetCustomSounds | null>(
        "pick_and_set_pet_custom_sound",
        { petId, slot },
      );
      if (next) {
        setProfiles(next);
        return { imported: true, errorMessage: null };
      }
      return { imported: false, errorMessage: null };
    } catch (error) {
      return { imported: false, errorMessage: toErrorMessage(error) };
    } finally {
      setBusySlot(null);
    }
  }, []);

  const setSlotVolume = useCallback(
    async (petId: string, slot: string, volume: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(volume)));
      // Optimistic local patch for smooth slider drag
      setProfiles((prev) => {
        const existing = prev[petId];
        const existingSlot = existing?.slots?.[slot];
        if (!existing || !existingSlot) return prev;
        return {
          ...prev,
          [petId]: {
            ...existing,
            slots: {
              ...existing.slots,
              [slot]: { ...existingSlot, volume: clamped },
            },
          },
        };
      });
      if (!hasTauriRuntime()) return { errorMessage: null };
      try {
        const next = await invoke<AllPetCustomSounds>(
          "set_pet_custom_sound_volume",
          { petId, slot, volume: clamped },
        );
        setProfiles(next);
        return { errorMessage: null };
      } catch (error) {
        return { errorMessage: toErrorMessage(error) };
      }
    },
    [],
  );

  const resetSlot = useCallback(async (petId: string, slot: string) => {
    if (!hasTauriRuntime()) return { errorMessage: null };
    try {
      const next = await invoke<AllPetCustomSounds>(
        "reset_pet_custom_sound_slot",
        { petId, slot },
      );
      setProfiles(next);
      return { errorMessage: null };
    } catch (error) {
      return { errorMessage: toErrorMessage(error) };
    }
  }, []);

  const resetAllForPet = useCallback(async (petId: string) => {
    if (!hasTauriRuntime()) return { errorMessage: null };
    try {
      const next = await invoke<AllPetCustomSounds>(
        "reset_all_pet_custom_sounds",
        { petId },
      );
      setProfiles(next);
      return { errorMessage: null };
    } catch (error) {
      return { errorMessage: toErrorMessage(error) };
    }
  }, []);

  return {
    profiles,
    busySlot,
    setEnabled,
    pickAndImportSlot,
    setSlotVolume,
    resetSlot,
    resetAllForPet,
  };
}
