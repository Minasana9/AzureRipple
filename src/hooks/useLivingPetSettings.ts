import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useState } from "react";

import {
  LIVING_PET_CLICK_COUNT_CHANGED_EVENT,
  LIVING_PET_CLICK_STATS_STORAGE_KEY,
  LIVING_PET_COUNT_RESET_EVENT,
  LIVING_PET_PREFS_CHANGED_EVENT,
  LIVING_PET_PREFS_STORAGE_KEY,
  loadLivingPetPrefs,
  loadTodayClickCount,
  normalizeLivingPetPrefs,
  resetTodayClickCount,
  saveLivingPetPrefs,
} from "../lib/livingPetPrefs";
import type { LivingPetPrefs } from "../lib/livingPetPrefs";
import type { TypingPulsePayload, TypingStatsSnapshot } from "./useLivingPetSense";

function hasTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export type UseLivingPetSettingsResult = {
  prefs: LivingPetPrefs;
  todayCount: number;
  todayClickCount: number;
  resettingCount: boolean;
  updatePref: <K extends keyof LivingPetPrefs>(
    key: K,
    value: LivingPetPrefs[K],
  ) => void;
  resetTodayCount: () => Promise<{ errorMessage?: string }>;
};

export function useLivingPetSettings(): UseLivingPetSettingsResult {
  const [prefs, setPrefs] = useState<LivingPetPrefs>(() => loadLivingPetPrefs());
  const [todayCount, setTodayCount] = useState(0);
  const [todayClickCount, setTodayClickCount] = useState(() => loadTodayClickCount());
  const [resettingCount, setResettingCount] = useState(false);

  useEffect(() => {
    let disposed = false;
    const unlisteners: Array<() => void> = [];

    const onStorage = (event: StorageEvent) => {
      if (event.key === LIVING_PET_PREFS_STORAGE_KEY) {
        setPrefs(loadLivingPetPrefs());
      } else if (event.key === LIVING_PET_CLICK_STATS_STORAGE_KEY) {
        setTodayClickCount(loadTodayClickCount());
      }
    };
    window.addEventListener("storage", onStorage);

    if (hasTauriRuntime()) {
      void invoke<TypingStatsSnapshot>("get_typing_stats")
        .then((snapshot) => {
          if (!disposed && snapshot) {
            setTodayCount(snapshot.todayCount ?? 0);
          }
        })
        .catch(() => undefined);

      const register = async () => {
        const cleanups = await Promise.all([
          listen<TypingPulsePayload>("typing-pulse", (event) => {
            if (!disposed && typeof event.payload?.todayCount === "number") {
              setTodayCount(event.payload.todayCount);
            }
          }),
          listen<Partial<LivingPetPrefs>>(
            LIVING_PET_PREFS_CHANGED_EVENT,
            (event) => {
              if (!disposed) {
                setPrefs(normalizeLivingPetPrefs(event.payload));
              }
            },
          ),
          listen<number>(LIVING_PET_COUNT_RESET_EVENT, (event) => {
            if (!disposed) {
              setTodayCount(typeof event.payload === "number" ? event.payload : 0);
            }
          }),
          listen<number>(LIVING_PET_CLICK_COUNT_CHANGED_EVENT, (event) => {
            if (!disposed) {
              setTodayClickCount(typeof event.payload === "number" ? event.payload : 0);
            }
          }),
        ]);
        if (disposed) {
          cleanups.forEach((fn) => fn());
        } else {
          unlisteners.push(...cleanups);
        }
      };

      void register();
    }

    return () => {
      disposed = true;
      window.removeEventListener("storage", onStorage);
      unlisteners.forEach((fn) => fn());
    };
  }, []);

  const updatePref = useCallback(
    <K extends keyof LivingPetPrefs>(key: K, value: LivingPetPrefs[K]) => {
      setPrefs((current) => {
        const next = { ...current, [key]: value };
        void saveLivingPetPrefs(next);
        return next;
      });
    },
    [],
  );

  const resetTodayCount = useCallback(async () => {
    setResettingCount(true);
    try {
      const nextClickCount = resetTodayClickCount();
      setTodayClickCount(nextClickCount);
      let nextCount = 0;
      if (hasTauriRuntime()) {
        nextCount = await invoke<number>("reset_today_typing_count");
        await emit(LIVING_PET_COUNT_RESET_EVENT, nextCount);
      }
      setTodayCount(nextCount);
      return {};
    } catch (error) {
      return {
        errorMessage: error instanceof Error ? error.message : String(error),
      };
    } finally {
      setResettingCount(false);
    }
  }, []);

  return {
    prefs,
    todayCount,
    todayClickCount,
    resettingCount,
    updatePref,
    resetTodayCount,
  };
}
