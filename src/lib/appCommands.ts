import { invoke } from "@tauri-apps/api/core";

import { appStore } from "./appStore";
import {
  beginPetWindowSizeCommand,
  finishPetWindowSizeCommand,
  isLatestPetWindowSizeCommand,
} from "./appStateGuards";
import type {
  AppState,
  LocalePreference,
  PetImportCommitResult,
  PetInteractionPrefs,
  PetImportPreviewBatch,
  PetImportSession,
  PetSummary,
  PetWindowSize,
} from "./appTypes";

export type CommandResult = { errorMessage: string | null };

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function patchAppState(next: AppState): void {
  appStore.patch({ appState: next });
}

export async function reloadAppStore(): Promise<CommandResult> {
  appStore.patch({ loadStatus: "loading", loadError: null });
  try {
    const app = await invoke<AppState>("get_app_state");
    appStore.patch({
      loadStatus: "ready",
      loadError: null,
      appState: app,
    });
    return { errorMessage: null };
  } catch (error) {
    const message = toMessage(error);
    appStore.patch({ loadStatus: "error", loadError: message });
    return { errorMessage: message };
  }
}

export async function selectPet(pet: PetSummary): Promise<CommandResult> {
  const prevAppState = appStore.get().appState;
  if (prevAppState && prevAppState.currentPetId !== pet.id) {
    appStore.patch({
      appState: { ...prevAppState, currentPetId: pet.id },
      isSelecting: true,
    });
  } else {
    appStore.patch({ isSelecting: true });
  }
  try {
    const next = await invoke<AppState>("select_pet", { petId: pet.id });
    patchAppState(next);
    return { errorMessage: null };
  } catch (error) {
    if (prevAppState) {
      appStore.patch({ appState: prevAppState });
    }
    return { errorMessage: toMessage(error) };
  } finally {
    appStore.patch({ isSelecting: false });
  }
}

export async function selectSoundPack(soundPackId: string): Promise<CommandResult> {
  try {
    const next = await invoke<AppState>("select_sound_pack", { soundPackId });
    patchAppState(next);
    return { errorMessage: null };
  } catch (error) {
    return { errorMessage: toMessage(error) };
  }
}

export async function setPetWindowSize(
  size: PetWindowSize,
): Promise<CommandResult> {
  const sequence = beginPetWindowSizeCommand(size);
  try {
    const next = await invoke<AppState>("set_pet_window_size", { size });
    if (isLatestPetWindowSizeCommand(sequence)) {
      patchAppState(next);
    }
    return { errorMessage: null };
  } catch (error) {
    if (!isLatestPetWindowSizeCommand(sequence)) {
      return { errorMessage: null };
    }
    return { errorMessage: toMessage(error) };
  } finally {
    finishPetWindowSizeCommand(sequence);
  }
}

export async function openSettingsWindow(): Promise<CommandResult> {
  try {
    await invoke("open_settings_window");
    return { errorMessage: null };
  } catch (error) {
    return { errorMessage: toMessage(error) };
  }
}

export async function showMainWindow(): Promise<CommandResult> {
  try {
    await invoke("show_main_window");
    return { errorMessage: null };
  } catch (error) {
    return { errorMessage: toMessage(error) };
  }
}

export async function toggleMainWindow(): Promise<
  CommandResult & { visible: boolean }
> {
  try {
    const visible = await invoke<boolean>("toggle_main_window");
    return { visible, errorMessage: null };
  } catch (error) {
    return { visible: false, errorMessage: toMessage(error) };
  }
}

export async function setLocalePreference(
  localePreference: LocalePreference,
): Promise<CommandResult> {
  try {
    const next = await invoke<AppState>("set_locale_preference", {
      localePreference,
    });
    patchAppState(next);
    return { errorMessage: null };
  } catch (error) {
    return { errorMessage: toMessage(error) };
  }
}

export async function setPetInteractions(
  prefs: PetInteractionPrefs,
): Promise<CommandResult> {
  try {
    const next = await invoke<AppState>("set_pet_interactions", { prefs });
    patchAppState(next);
    return { errorMessage: null };
  } catch (error) {
    return { errorMessage: toMessage(error) };
  }
}

export async function setPetVisible(visible: boolean): Promise<CommandResult> {
  const snapshot = appStore.get();
  if (snapshot.petVisibleLoaded && visible === snapshot.petVisible) {
    return { errorMessage: null };
  }
  try {
    const next = await invoke<boolean>("toggle_pet_window_visibility");
    appStore.patch({ petVisible: next, petVisibleLoaded: true });
    return { errorMessage: null };
  } catch (error) {
    return { errorMessage: toMessage(error) };
  }
}

async function refreshPetListsInternal(): Promise<CommandResult> {
  try {
    const next = await invoke<AppState>("get_app_state");
    appStore.patch({ appState: next });
    return { errorMessage: null };
  } catch (error) {
    return { errorMessage: toMessage(error) };
  }
}

export const refreshPetLists = refreshPetListsInternal;

export async function createPetImportSession(): Promise<
  CommandResult & { session: PetImportSession | null }
> {
  try {
    const session = await invoke<PetImportSession>("create_pet_import_session");
    return { errorMessage: null, session };
  } catch (error) {
    return { errorMessage: toMessage(error), session: null };
  }
}

async function previewPetImports(
  command:
    | "preview_codex_pet_imports"
    | "preview_pet_import_folders",
  args: Record<string, unknown>,
): Promise<CommandResult & { batch: PetImportPreviewBatch | null }> {
  appStore.patch({ petBusyId: "import-preview" });
  try {
    const batch = await invoke<PetImportPreviewBatch>(command, args);
    return { errorMessage: null, batch };
  } catch (error) {
    return { errorMessage: toMessage(error), batch: null };
  } finally {
    appStore.patch({ petBusyId: null });
  }
}

export async function previewCodexPetImports(
  sessionId: string,
): Promise<CommandResult & { batch: PetImportPreviewBatch | null }> {
  return previewPetImports("preview_codex_pet_imports", { sessionId });
}

export async function previewPetImportFolders(
  sessionId: string,
  folderPaths: string[],
): Promise<CommandResult & { batch: PetImportPreviewBatch | null }> {
  return previewPetImports("preview_pet_import_folders", {
    sessionId,
    folderPaths,
  });
}

export async function commitPetImportPreviews(
  sessionId: string,
  previewIds: string[],
): Promise<CommandResult & { result: PetImportCommitResult | null }> {
  appStore.patch({ petBusyId: "import-commit" });
  try {
    const result = await invoke<PetImportCommitResult>(
      "commit_pet_import_previews",
      { sessionId, previewIds },
    );
    appStore.patch({ appState: result.state });
    await refreshPetListsInternal();
    return { errorMessage: null, result };
  } catch (error) {
    return { errorMessage: toMessage(error), result: null };
  } finally {
    appStore.patch({ petBusyId: null });
  }
}

export async function discardPetImportPreviews(
  sessionId: string,
): Promise<CommandResult> {
  try {
    await invoke("discard_pet_import_previews", { sessionId });
    return { errorMessage: null };
  } catch (error) {
    return { errorMessage: toMessage(error) };
  }
}

export async function getDownloadsDir(): Promise<string | null> {
  try {
    return await invoke<string | null>("get_downloads_dir");
  } catch {
    return null;
  }
}

export async function resetPetWindowPosition(): Promise<CommandResult> {
  try {
    await invoke("reset_pet_window_position");
    return { errorMessage: null };
  } catch (error) {
    return { errorMessage: toMessage(error) };
  }
}

export async function runPetStartupWindowAnimation(
  durationMs: number,
): Promise<CommandResult & { completed: boolean }> {
  try {
    const completed = await invoke<boolean>("run_pet_startup_window_animation", {
      durationMs,
    });
    return { completed, errorMessage: null };
  } catch (error) {
    return { completed: false, errorMessage: toMessage(error) };
  }
}

export async function removePet(pet: PetSummary): Promise<CommandResult> {
  appStore.patch({ petBusyId: pet.id });
  try {
    await invoke<AppState>("remove_pet", { petId: pet.id });
    return await refreshPetListsInternal();
  } catch (error) {
    return { errorMessage: toMessage(error) };
  } finally {
    appStore.patch({ petBusyId: null });
  }
}
