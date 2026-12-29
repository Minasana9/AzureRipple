import { emit } from "@tauri-apps/api/event";

export const LIVING_PET_PREFS_STORAGE_KEY = "azureripple.livingPetPrefs.v1";
export const LIVING_PET_PREFS_CHANGED_EVENT = "azureripple-living-pet-prefs-changed";
export const LIVING_PET_COUNT_RESET_EVENT = "azureripple-typing-count-reset";
export const LIVING_PET_CLICK_STATS_STORAGE_KEY = "azureripple.petClickStats.v1";
export const LIVING_PET_CLICK_COUNT_CHANGED_EVENT = "azureripple-pet-click-count-changed";

function localDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function loadTodayClickCount(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(LIVING_PET_CLICK_STATS_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date?: string; count?: number };
    if (parsed.date === localDateKey() && typeof parsed.count === "number") {
      return Math.max(0, Math.floor(parsed.count));
    }
    return 0;
  } catch {
    return 0;
  }
}

export function saveTodayClickCount(count: number): number {
  const normalized = Math.max(0, Math.floor(count));
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        LIVING_PET_CLICK_STATS_STORAGE_KEY,
        JSON.stringify({ date: localDateKey(), count: normalized }),
      );
    } catch {
      // Ignore storage errors
    }
    if ("__TAURI_INTERNALS__" in window) {
      void emit(LIVING_PET_CLICK_COUNT_CHANGED_EVENT, normalized).catch(
        () => undefined,
      );
    }
  }
  return normalized;
}

export function incrementTodayClickCount(): number {
  return saveTodayClickCount(loadTodayClickCount() + 1);
}

export function resetTodayClickCount(): number {
  return saveTodayClickCount(0);
}

export type LivingPetPrefs = {
  typingEnabled: boolean;
  showTypingDesk: boolean;
  musicSenseEnabled: boolean;
  sleepyModeEnabled: boolean;
  showHoverStats: boolean;
};

export const defaultLivingPetPrefs: LivingPetPrefs = {
  typingEnabled: true,
  showTypingDesk: true,
  musicSenseEnabled: true,
  sleepyModeEnabled: true,
  showHoverStats: true,
};

export function normalizeLivingPetPrefs(
  raw: Partial<LivingPetPrefs> | null | undefined,
): LivingPetPrefs {
  return {
    typingEnabled:
      typeof raw?.typingEnabled === "boolean"
        ? raw.typingEnabled
        : defaultLivingPetPrefs.typingEnabled,
    showTypingDesk:
      typeof raw?.showTypingDesk === "boolean"
        ? raw.showTypingDesk
        : defaultLivingPetPrefs.showTypingDesk,
    musicSenseEnabled:
      typeof raw?.musicSenseEnabled === "boolean"
        ? raw.musicSenseEnabled
        : defaultLivingPetPrefs.musicSenseEnabled,
    sleepyModeEnabled:
      typeof raw?.sleepyModeEnabled === "boolean"
        ? raw.sleepyModeEnabled
        : defaultLivingPetPrefs.sleepyModeEnabled,
    showHoverStats:
      typeof raw?.showHoverStats === "boolean"
        ? raw.showHoverStats
        : defaultLivingPetPrefs.showHoverStats,
  };
}

export function loadLivingPetPrefs(): LivingPetPrefs {
  if (typeof window === "undefined") {
    return defaultLivingPetPrefs;
  }
  try {
    const raw = window.localStorage.getItem(LIVING_PET_PREFS_STORAGE_KEY);
    if (!raw) {
      return defaultLivingPetPrefs;
    }
    const parsed = JSON.parse(raw) as Partial<LivingPetPrefs>;
    return normalizeLivingPetPrefs(parsed);
  } catch {
    return defaultLivingPetPrefs;
  }
}

export async function saveLivingPetPrefs(
  next: LivingPetPrefs,
): Promise<LivingPetPrefs> {
  const normalized = normalizeLivingPetPrefs(next);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        LIVING_PET_PREFS_STORAGE_KEY,
        JSON.stringify(normalized),
      );
    } catch {
      // Ignore storage quota / private-mode errors
    }
  }
  if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) {
    try {
      await emit(LIVING_PET_PREFS_CHANGED_EVENT, normalized);
    } catch {
      // Ignore if event bridge is unavailable
    }
  }
  return normalized;
}
