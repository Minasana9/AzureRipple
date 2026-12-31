import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { House, Info, PawPrint, Settings2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { toast } from "sonner";

import azurerippleLogoUrl from "./assets/logo.png";
import { ErrorView, LoadingView } from "./components/AppShell";
import { SettingsAboutSection } from "./components/SettingsAboutSection";
import { SettingsHouse, HouseCompanion } from "./components/SettingsHouse";
import { SettingsNav } from "./components/SettingsNav";
import { SettingsPetSoundDrawer } from "./components/SettingsPetSoundDrawer";
import { SettingsPetsSection } from "./components/SettingsPetsSection";
import { SettingsPreferencesSection } from "./components/SettingsPreferencesSection";
import { SettingsSectionHost } from "./components/SettingsSectionHost";
import { usePetCustomSounds } from "./hooks/usePetCustomSounds";
import type {
  SettingsNavItem,
  SettingsSectionId,
} from "./lib/settingsTypes";
import { Toaster } from "./components/ui/sonner";
import {
  useAppState,
  useCodexPets,
  useIsSelecting,
  useLoadState,
  usePetVisible,
} from "./hooks/useAppStore";
import * as commands from "./lib/appCommands";
import { createTranslator } from "./lib/i18n";
import { getPetActionConfig } from "./lib/petActionConfigs";
import type { PetSummary } from "./lib/appTypes";
import { defaultPetInteractionPrefs } from "./lib/appTypes";
import { defaultPetWindowSize } from "./lib/petWindowUi";

const emptyPetSummaries: PetSummary[] = [];

const isWindows = /windows/i.test(navigator.userAgent);

const SETTINGS_PANEL_ID = "settings-section-panel";

const NAV_ITEMS: SettingsNavItem[] = [
  { id: "pets", icon: PawPrint, labelKey: "navPets" },
  { id: "house", icon: House, labelKey: "navHouse" },
  { id: "preferences", icon: Settings2, labelKey: "navPreferences" },
  { id: "about", icon: Info, labelKey: "navAbout" },
];

declare global {
  interface Window {
    __AZURERIPPLE_INITIAL_SETTINGS_SECTION__?: unknown;
  }
}

function isSettingsSectionId(value: unknown): value is SettingsSectionId {
  return typeof value === "string" && NAV_ITEMS.some((item) => item.id === value);
}

function initialSettingsSection(): SettingsSectionId {
  const section = window.__AZURERIPPLE_INITIAL_SETTINGS_SECTION__;
  return isSettingsSectionId(section) ? section : "pets";
}

const reportErr = (errorMessage: string | null) => {
  if (errorMessage) toast.error(errorMessage);
};

const resetPetWindowPosition = async () => {
  const r = await commands.resetPetWindowPosition();
  return r.errorMessage ? { errorMessage: r.errorMessage } : {};
};

const selectPet = async (pet: PetSummary) => {
  const r = await commands.selectPet(pet);
  reportErr(r.errorMessage);
};
const setPetWindowSize = async (size: number) => {
  const r = await commands.setPetWindowSize(size);
  reportErr(r.errorMessage);
};
const setLocalePreference = async (
  pref: Parameters<typeof commands.setLocalePreference>[0],
) => {
  const r = await commands.setLocalePreference(pref);
  reportErr(r.errorMessage);
};
const setPetInteractions = async (
  prefs: Parameters<typeof commands.setPetInteractions>[0],
) => {
  const r = await commands.setPetInteractions(prefs);
  reportErr(r.errorMessage);
};
const selectSoundPack = async (soundPackId: string) => {
  const r = await commands.selectSoundPack(soundPackId);
  reportErr(r.errorMessage);
};
const setPetVisible = async (visible: boolean) => {
  const r = await commands.setPetVisible(visible);
  reportErr(r.errorMessage);
};
const refreshPetLists = async () => {
  const r = await commands.refreshPetLists();
  reportErr(r.errorMessage);
  return { errorMessage: r.errorMessage };
};
const removePet = async (pet: PetSummary) => {
  const r = await commands.removePet(pet);
  reportErr(r.errorMessage);
};

const startSettingsDrag = (event: ReactPointerEvent<HTMLElement>) => {
  if (event.button !== 0) {
    return;
  }
  const target = event.target;
  if (
    target instanceof Element &&
    target.closest(
      "button, input, select, textarea, a, [role='button'], [data-settings-no-drag]",
    )
  ) {
    return;
  }
  void getCurrentWebviewWindow().startDragging();
};

export function SettingsWindow() {
  const loadState = useLoadState();
  const appState = useAppState();
  const [activeSection, setActiveSection] =
    useState<SettingsSectionId>(initialSettingsSection);
  const [soundDrawerPetId, setSoundDrawerPetId] = useState<string | null>(null);
  const customSounds = usePetCustomSounds();
  const isReady = loadState.status === "ready" && appState !== null;
  const { busyId: petBusyId } = useCodexPets();
  const isSelecting = useIsSelecting();
  const reportedLoadErrorRef = useRef<string | null>(null);

  const reportLoadError = (errorMessage: string) => {
    reportedLoadErrorRef.current = errorMessage;
    toast.error(errorMessage, { id: "settings-load-error" });
  };

  const petVisible = usePetVisible(
    isReady && activeSection === "preferences",
  );

  useEffect(() => {
    if (loadState.status === "loading") return;
    const frameId = requestAnimationFrame(() => {
      void invoke("settings_window_ready").catch(() => undefined);
    });
    return () => cancelAnimationFrame(frameId);
  }, [loadState.status]);

  useEffect(() => {
    let dispose: (() => void) | undefined;
    let disposed = false;
    void listen<SettingsSectionId>("azureripple-navigate-to-section", (event) => {
      setActiveSection(event.payload);
    }).then((cleanup) => {
      if (disposed) {
        cleanup();
      } else {
        dispose = cleanup;
      }
    });
    return () => {
      disposed = true;
      dispose?.();
    };
  }, []);

  useEffect(() => {
    // Suppress the webview's built-in right-click menu (Reload, Back, etc.)
    // in production. Kept on in dev so we still get Inspect / Reload while
    // iterating.
    if (!import.meta.env.PROD) return;
    const suppress = (event: MouseEvent) => event.preventDefault();
    window.addEventListener("contextmenu", suppress);
    return () => window.removeEventListener("contextmenu", suppress);
  }, []);

  const t = useMemo(
    () => createTranslator(appState?.locale ?? navigator.language),
    [appState?.locale],
  );

  useEffect(() => {
    if (loadState.status !== "error") {
      reportedLoadErrorRef.current = null;
      return;
    }
    if (
      loadState.error &&
      reportedLoadErrorRef.current !== loadState.error
    ) {
      reportLoadError(loadState.error);
    }
  }, [loadState.error, loadState.status]);

  const retryLoad = async () => {
    const result = await commands.reloadAppStore();
    if (result.errorMessage) {
      reportLoadError(result.errorMessage);
    }
  };

  const renderActiveSection = () => {
    if (loadState.status === "error") {
      return (
        <ErrorView
          embedded
          onRetry={() => void retryLoad()}
          retryLabel={t("retry")}
        />
      );
    }

    if (!appState) {
      return <LoadingView embedded />;
    }

    const installedPets = appState.pets ?? emptyPetSummaries;
    const currentPetId = appState.currentPetId ?? "";
    const petWindowSize = appState.petWindowSize ?? defaultPetWindowSize;

    switch (activeSection) {
      case "pets":
        return (
          <SettingsPetsSection
            currentPetId={currentPetId}
            customSoundProfiles={customSounds.profiles}
            installedPets={installedPets}
            isSelecting={isSelecting}
            isZh={appState.locale === "zh-CN"}
            onOpenPetSounds={(pet) => setSoundDrawerPetId(pet.id)}
            petBusyId={petBusyId}
            refreshPetLists={refreshPetLists}
            removePet={removePet}
            selectPet={selectPet}
            t={t}
          />
        );
      case "house":
        return (
          <SettingsHouse pets={installedPets} currentId={currentPetId}
            zh={appState.locale === "zh-CN"} onSelect={selectPet} busy={isSelecting} />
        );
      case "preferences":
        return (
          <SettingsPreferencesSection
            soundPacks={appState.soundPacks ?? []}
            currentSoundPackId={appState.currentSoundPackId ?? ""}
            locale={appState.locale === "zh-CN" ? "zh-CN" : "en-US"}
            petInteractions={
              appState.petInteractions ?? defaultPetInteractionPrefs
            }
            petVisible={petVisible}
            petWindowSize={petWindowSize}
            resetPetWindowPosition={resetPetWindowPosition}
            setLocalePreference={setLocalePreference}
            setPetInteractions={setPetInteractions}
            setPetVisible={setPetVisible}
            setPetWindowSize={setPetWindowSize}
            selectSoundPack={selectSoundPack}
            t={t}
          />
        );
      case "about":
        return <SettingsAboutSection t={t} />;
    }
  };

  const selectedPet = useMemo(() => {
    if (!appState) return null;
    return (
      appState.pets.find((p) => p.id === appState.currentPetId) ??
      appState.pets[0] ??
      null
    );
  }, [appState]);

  const soundDrawerPet = useMemo(() => {
    if (!appState || !soundDrawerPetId) return null;
    return appState.pets.find((p) => p.id === soundDrawerPetId) ?? null;
  }, [appState, soundDrawerPetId]);

  const activeBuiltInSounds = useMemo(() => {
    if (!appState) return undefined;
    const pack =
      appState.soundPacks?.find((p) => p.id === appState.currentSoundPackId) ??
      appState.soundPacks?.[0];
    return pack?.sounds;
  }, [appState]);

  const memberTheme = useMemo(
    () => getPetActionConfig(selectedPet?.slug),
    [selectedPet?.slug],
  );

  const shellStyle = useMemo(
    () =>
      ({
        "--member-accent": memberTheme.accentColor,
        "--member-accent-soft": memberTheme.accentSoft,
        "--member-accent-text": memberTheme.accentText,
      }) as CSSProperties,
    [memberTheme],
  );

  return (
    <main
      aria-busy={loadState.status === "loading"}
      className="settings-window"
    >
      <div className="settings-shell" style={shellStyle}>
        <aside
          className="settings-sidebar"
          {...(isWindows
            ? { "data-tauri-drag-region": true, onPointerDown: startSettingsDrag }
            : {})}
        >
          <div className="settings-sidebar-brand">
            <img
              alt=""
              aria-hidden="true"
              className="settings-logo-image"
              draggable={false}
              src={azurerippleLogoUrl}
            />
            <span className="settings-brand-name">TwicePal</span>
          </div>
          <SettingsNav
            active={activeSection}
            items={NAV_ITEMS}
            onChange={setActiveSection}
            panelId={SETTINGS_PANEL_ID}
            t={t}
          />
          {activeSection === "house" && appState && (
            <HouseCompanion pet={selectedPet ?? undefined}
              zh={appState.locale === "zh-CN"} />
          )}
        </aside>

        {!isWindows && (
          <header
            aria-hidden="true"
            className="settings-titlebar"
            data-tauri-drag-region
            onPointerDown={startSettingsDrag}
          >
            <span
              aria-hidden="true"
              className="settings-titlebar-traffic-lights"
              data-settings-no-drag
            />
          </header>
        )}

        <SettingsSectionHost
          activeSection={activeSection}
          id={SETTINGS_PANEL_ID}
        >
          {renderActiveSection()}
        </SettingsSectionHost>

        <SettingsPetSoundDrawer
          builtInSounds={activeBuiltInSounds}
          busySlot={customSounds.busySlot}
          isZh={appState?.locale !== "en-US"}
          onClose={() => setSoundDrawerPetId(null)}
          onPickSlot={customSounds.pickAndImportSlot}
          onResetAll={customSounds.resetAllForPet}
          onResetSlot={customSounds.resetSlot}
          onSetEnabled={customSounds.setEnabled}
          onSetVolume={customSounds.setSlotVolume}
          open={activeSection === "pets" && soundDrawerPet !== null}
          pet={soundDrawerPet}
          profile={
            soundDrawerPet ? customSounds.profiles[soundDrawerPet.id] : undefined
          }
        />
      </div>
      <Toaster />
    </main>
  );
}
