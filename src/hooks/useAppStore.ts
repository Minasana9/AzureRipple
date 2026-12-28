import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { useEffect, useMemo, useSyncExternalStore } from "react";

import {
  appStore,
  type AppStoreSnapshot,
} from "../lib/appStore";
import { shouldApplyIncomingAppState } from "../lib/appStateGuards";
import type {
  AppState,
  SoundPackSummary,
  PetInteractionPrefs,
  PetSummary,
  PetWindowSize,
} from "../lib/appTypes";
import { defaultPetInteractionPrefs } from "../lib/appTypes";
import { defaultPetWindowSize } from "../lib/petWindowUi";

const APP_STATE_CHANGED_EVENT = "azureripple-app-state-changed";
const PET_WINDOW_VISIBILITY_CHANGED_EVENT = "azureripple-pet-window-visibility-changed";

let petVisibleLoadPromise: Promise<void> | null = null;

function loadPetVisibleOnce(): Promise<void> {
  if (appStore.get().petVisibleLoaded) {
    return Promise.resolve();
  }
  if (petVisibleLoadPromise) {
    return petVisibleLoadPromise;
  }

  petVisibleLoadPromise = invoke<boolean>("get_pet_window_visible")
    .then((petVisible) => {
      appStore.patch({ petVisible, petVisibleLoaded: true });
    })
    .catch(() => {
      // Retry the next time Preferences is activated.
    })
    .finally(() => {
      petVisibleLoadPromise = null;
    });

  return petVisibleLoadPromise;
}

export function useAppSlice<T>(selector: (s: AppStoreSnapshot) => T): T {
  return useSyncExternalStore(
    appStore.subscribe,
    () => selector(appStore.get()),
    () => selector(appStore.get()),
  );
}

export function useBootstrapAppStore(): void {
  useEffect(() => {
    let cancelled = false;
    const unlistens: Array<() => void> = [];

    void (async () => {
      try {
        const app = await invoke<AppState>("get_app_state");
        if (cancelled) return;
        appStore.patch({
          loadStatus: "ready",
          loadError: null,
          appState: app,
        });
      } catch (error) {
        if (cancelled) return;
        appStore.patch({
          loadStatus: "error",
          loadError: error instanceof Error ? error.message : String(error),
        });
      }
    })();

    const win = getCurrentWebviewWindow();

    const subscribe = <T,>(
      event: string,
      handler: (payload: T) => void,
    ): void => {
      let unlistenFn: (() => void) | null = null;
      let unlistened = false;
      void win.listen<T>(event, (e) => handler(e.payload)).then((fn) => {
        if (unlistened) {
          fn();
        } else {
          unlistenFn = fn;
        }
      });
      unlistens.push(() => {
        unlistened = true;
        unlistenFn?.();
      });
    };

    subscribe<AppState>(APP_STATE_CHANGED_EVENT, (payload) => {
      if (!shouldApplyIncomingAppState(payload)) {
        return;
      }
      appStore.patch({ appState: payload });
    });

    subscribe<boolean>(PET_WINDOW_VISIBILITY_CHANGED_EVENT, (payload) => {
      appStore.patch({ petVisible: payload, petVisibleLoaded: true });
    });

    return () => {
      cancelled = true;
      unlistens.forEach((fn) => fn());
    };
  }, []);
}

export function useLoadState(): {
  status: AppStoreSnapshot["loadStatus"];
  error: string | null;
} {
  const status = useAppSlice((s) => s.loadStatus);
  const error = useAppSlice((s) => s.loadError);
  return useMemo(() => ({ status, error }), [status, error]);
}

export function useSelectedPet(): PetSummary | null {
  return useAppSlice((s) => {
    const app = s.appState;
    if (!app) return null;
    return app.pets.find((p) => p.id === app.currentPetId) ?? app.pets[0] ?? null;
  });
}

export function useSelectedSoundPack(): SoundPackSummary | null {
  return useAppSlice((s) => {
    const app = s.appState;
    if (!app) return null;
    const soundPacks = app.soundPacks ?? [];
    const currentSoundPackId = app.currentSoundPackId ?? "";
    return (
      soundPacks.find((pack) => pack.id === currentSoundPackId) ??
      soundPacks[0] ??
      null
    );
  });
}

export function usePetWindowSize(): PetWindowSize {
  return useAppSlice((s) => s.appState?.petWindowSize ?? defaultPetWindowSize);
}

export function useLocale(): "en-US" | "zh-CN" {
  return useAppSlice((s) => s.appState?.locale ?? "en-US");
}

export function usePetInteractions(): PetInteractionPrefs {
  return useAppSlice(
    (s) => s.appState?.petInteractions ?? defaultPetInteractionPrefs,
  );
}

export function usePetVisible(enabled = false): boolean {
  const petVisible = useAppSlice((s) => s.petVisible);
  const petVisibleLoaded = useAppSlice((s) => s.petVisibleLoaded);
  useEffect(() => {
    if (!enabled || petVisibleLoaded) return;
    void loadPetVisibleOnce();
  }, [enabled, petVisibleLoaded]);
  return petVisible;
}

export function useCodexPets(): {
  codexPets: PetSummary[];
  busyId: string | null;
} {
  const codexPets = useAppSlice((s) => s.codexPets);
  const busyId = useAppSlice((s) => s.petBusyId);
  return useMemo(() => ({ codexPets, busyId }), [codexPets, busyId]);
}

export function useIsSelecting(): boolean {
  return useAppSlice((s) => s.isSelecting);
}

export function useAppState(): AppState | null {
  return useAppSlice((s) => s.appState);
}
