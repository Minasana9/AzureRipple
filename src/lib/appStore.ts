import type {
  AppState,
  PetSummary,
} from "./appTypes";

export type AppStoreSnapshot = {
  loadStatus: "loading" | "ready" | "error";
  loadError: string | null;

  appState: AppState | null;
  petVisible: boolean;
  petVisibleLoaded: boolean;
  codexPets: PetSummary[];

  petBusyId: string | null;
  isSelecting: boolean;
};

const INITIAL_SNAPSHOT: AppStoreSnapshot = {
  loadStatus: "loading",
  loadError: null,
  appState: null,
  petVisible: true,
  petVisibleLoaded: false,
  codexPets: [],
  petBusyId: null,
  isSelecting: false,
};

let snapshot: AppStoreSnapshot = INITIAL_SNAPSHOT;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export const appStore = {
  get(): AppStoreSnapshot {
    return snapshot;
  },
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  patch(partial: Partial<AppStoreSnapshot>): void {
    snapshot = { ...snapshot, ...partial };
    notify();
  },
  reset(): void {
    snapshot = INITIAL_SNAPSHOT;
    notify();
  },
};
