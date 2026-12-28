import { invoke } from "@tauri-apps/api/core";
import { emit } from "@tauri-apps/api/event";
import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { toast } from "sonner";

import type {
  SoundPackSummary,
  CooldownStyle,
  LocalePreference,
  PetInteractionPrefs,
  PetWindowSize,
} from "../lib/appTypes";
import {
  maxPetWindowSize,
  minPetWindowSize,
  petWindowSizeSliderDragEvent,
  petWindowSizeSliderDragStartDistancePx,
} from "../lib/petWindowUi";
import type { PetWindowSizeSliderDragPayload } from "../lib/petWindowUi";
import { Button } from "./ui/button";
import { RadioGroup } from "./ui/radio-group";
import { Slider } from "./ui/slider";
import { Switch } from "./ui/switch";
import { SettingsSoundPackSelect } from "./SettingsSoundPackSelect";

import type { Translator } from "../lib/settingsTypes";

const SUCCESS_TOAST_DURATION_MS = 1800;

const emitSliderDrag = (
  phase: PetWindowSizeSliderDragPayload["phase"],
  size?: PetWindowSize,
) => {
  void emit(petWindowSizeSliderDragEvent, size === undefined ? { phase } : { phase, size });
};

interface SettingsPreferencesSectionProps {
  locale: "en-US" | "zh-CN";
  setLocalePreference: (next: LocalePreference) => void;
  petVisible: boolean;
  setPetVisible: (visible: boolean) => void;
  petWindowSize: PetWindowSize;
  setPetWindowSize: (size: PetWindowSize) => void;
  resetPetWindowPosition: () => Promise<{ errorMessage?: string }>;
  petInteractions: PetInteractionPrefs;
  setPetInteractions: (prefs: PetInteractionPrefs) => void;
  soundPacks: SoundPackSummary[];
  currentSoundPackId: string;
  selectSoundPack: (soundPackId: string) => Promise<void>;
  t: Translator;
}

export function SettingsPreferencesSection({
  locale,
  setLocalePreference,
  petVisible,
  setPetVisible,
  petWindowSize,
  setPetWindowSize,
  resetPetWindowPosition,
  petInteractions,
  setPetInteractions,
  soundPacks,
  currentSoundPackId,
  selectSoundPack,
  t,
}: SettingsPreferencesSectionProps) {
  const [resetting, setResetting] = useState(false);
  const [autostartEnabled, setAutostartEnabled] = useState(false);
  const [autostartBusy, setAutostartBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void invoke<boolean>("get_autostart_enabled")
      .then((enabled) => {
        if (active) setAutostartEnabled(Boolean(enabled));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleToggleAutostart = async (next: boolean) => {
    if (autostartBusy) return;
    setAutostartBusy(true);
    try {
      const confirmed = await invoke<boolean>("set_autostart_enabled", {
        enabled: next,
      });
      setAutostartEnabled(Boolean(confirmed));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      setAutostartBusy(false);
    }
  };
  const [localPetWindowSize, setLocalPetWindowSize] = useState<PetWindowSize>(petWindowSize);
  const localSizeRef = useRef<PetWindowSize>(petWindowSize);
  const previewRafRef = useRef<number | null>(null);
  const pendingPreviewSizeRef = useRef<PetWindowSize | null>(null);
  const sizePointerRef = useRef<{
    startClientX: number;
    startClientY: number;
    started: boolean;
    dirty: boolean;
  } | null>(null);

  useEffect(() => {
    if (!sizePointerRef.current) {
      setLocalPetWindowSize(petWindowSize);
      localSizeRef.current = petWindowSize;
    }
  }, [petWindowSize]);

  useEffect(() => {
    return () => {
      if (previewRafRef.current !== null) {
        window.cancelAnimationFrame(previewRafRef.current);
        previewRafRef.current = null;
      }
    };
  }, []);

  const schedulePreviewEmit = (size: PetWindowSize) => {
    pendingPreviewSizeRef.current = size;
    if (previewRafRef.current !== null) {
      return;
    }
    previewRafRef.current = window.requestAnimationFrame(() => {
      previewRafRef.current = null;
      const next = pendingPreviewSizeRef.current;
      pendingPreviewSizeRef.current = null;
      if (next !== null) {
        emitSliderDrag("preview", next);
      }
    });
  };

  const startSizeSliderDrag = () => {
    if (sizePointerRef.current?.started) {
      return;
    }
    if (sizePointerRef.current) {
      sizePointerRef.current.started = true;
    }
    emitSliderDrag("start", localSizeRef.current);
  };

  const handleSizeEndRef = useRef<() => void>(() => undefined);

  const handleSizePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    sizePointerRef.current = {
      startClientX: event.clientX,
      startClientY: event.clientY,
      started: false,
      dirty: false,
    };
    emitSliderDrag("begin", localSizeRef.current);
    const onGlobalPointerUp = () => {
      window.removeEventListener("pointerup", onGlobalPointerUp);
      window.removeEventListener("pointercancel", onGlobalPointerUp);
      handleSizeEndRef.current();
    };
    window.addEventListener("pointerup", onGlobalPointerUp, { once: true });
    window.addEventListener("pointercancel", onGlobalPointerUp, { once: true });
  };

  const handleSizePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointer = sizePointerRef.current;
    if (!pointer || pointer.started) {
      return;
    }
    const distance = Math.hypot(
      event.clientX - pointer.startClientX,
      event.clientY - pointer.startClientY,
    );
    if (distance >= petWindowSizeSliderDragStartDistancePx) {
      startSizeSliderDrag();
    }
  };

  const handleSizeValueChange = (value: PetWindowSize) => {
    setLocalPetWindowSize(value);
    localSizeRef.current = value;
    if (sizePointerRef.current) {
      sizePointerRef.current.dirty = true;
      if (!sizePointerRef.current.started) {
        startSizeSliderDrag();
      }
      schedulePreviewEmit(value);
      return;
    }
    // Keyboard arrow adjustment or direct non-pointer change commits immediately.
    setPetWindowSize(value);
  };

  const handleSizeEnd = () => {
    const pointer = sizePointerRef.current;
    if (!pointer) {
      return;
    }
    sizePointerRef.current = null;
    if (previewRafRef.current !== null) {
      window.cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
    pendingPreviewSizeRef.current = null;
    const finalSize = localSizeRef.current;
    emitSliderDrag("end", finalSize);
    if (pointer.dirty && finalSize !== petWindowSize) {
      setPetWindowSize(finalSize);
    }
  };
  handleSizeEndRef.current = handleSizeEnd;

  const handleResetPosition = async () => {
    setResetting(true);
    try {
      const { errorMessage } = await resetPetWindowPosition();
      if (errorMessage) {
        toast.error(errorMessage);
        return;
      }
      toast.success(t("resetPositionSuccess"), { duration: SUCCESS_TOAST_DURATION_MS });
    } finally {
      setResetting(false);
    }
  };

  const setEnableClickSounds = (enableClickSounds: boolean) =>
    setPetInteractions({ ...petInteractions, enableClickSounds });

  const setEnableStartupAnimation = (enableStartupAnimation: boolean) =>
    setPetInteractions({ ...petInteractions, enableStartupAnimation });

  const autoHideFullscreen = petInteractions.autoHideFullscreen ?? true;
  const setAutoHideFullscreen = (next: boolean) =>
    setPetInteractions({ ...petInteractions, autoHideFullscreen: next });

  const autoRotatePets = petInteractions.autoRotatePets ?? false;
  const setAutoRotatePets = (next: boolean) =>
    setPetInteractions({ ...petInteractions, autoRotatePets: next });

  return (
    <div className="settings-preferences">
      <h2 id="settings-section-panel-heading">{t("preferencesTitle")}</h2>

      <section className="settings-preferences-group">
        <header className="settings-preferences-group-header">
          {t("petWindowHeading")}
        </header>
        <div className="settings-preferences-rows">
          <div className="settings-preferences-row">
            <div className="settings-preferences-row-text">
              <span className="settings-preferences-row-title">
                {t("showPet")}
              </span>
            </div>
            <div className="settings-preferences-row-control">
              <div
                className="settings-switch-row"
                onClick={() => setPetVisible(!petVisible)}
              >
                <Switch
                  aria-label={t("showPet")}
                  checked={petVisible}
                  onCheckedChange={setPetVisible}
                />
                <span
                  aria-hidden="true"
                  className="settings-switch-state"
                  data-active={petVisible ? "true" : "false"}
                >
                  {t(petVisible ? "switchStateOn" : "switchStateOff")}
                </span>
              </div>
            </div>
          </div>

          <div className="settings-preferences-row">
            <div className="settings-preferences-row-text">
              <span className="settings-preferences-row-title">
                {t("enableStartupAnimation")}
              </span>
              <p className="settings-preferences-row-description">
                {t("enableStartupAnimationDescription")}
              </p>
            </div>
            <div className="settings-preferences-row-control">
              <div
                className="settings-switch-row"
                onClick={() =>
                  setEnableStartupAnimation(!petInteractions.enableStartupAnimation)
                }
              >
                <Switch
                  aria-label={t("enableStartupAnimation")}
                  checked={petInteractions.enableStartupAnimation}
                  onCheckedChange={setEnableStartupAnimation}
                />
                <span
                  aria-hidden="true"
                  className="settings-switch-state"
                  data-active={
                    petInteractions.enableStartupAnimation ? "true" : "false"
                  }
                >
                  {t(
                    petInteractions.enableStartupAnimation
                      ? "switchStateOn"
                      : "switchStateOff",
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="settings-preferences-row">
            <div className="settings-preferences-row-text">
              <span className="settings-preferences-row-title">
                {t("autoHideFullscreen")}
              </span>
              <p className="settings-preferences-row-description">
                {t("autoHideFullscreenDescription")}
              </p>
            </div>
            <div className="settings-preferences-row-control">
              <div
                className="settings-switch-row"
                onClick={() => setAutoHideFullscreen(!autoHideFullscreen)}
              >
                <Switch
                  aria-label={t("autoHideFullscreen")}
                  checked={autoHideFullscreen}
                  onCheckedChange={setAutoHideFullscreen}
                />
                <span
                  aria-hidden="true"
                  className="settings-switch-state"
                  data-active={autoHideFullscreen ? "true" : "false"}
                >
                  {t(autoHideFullscreen ? "switchStateOn" : "switchStateOff")}
                </span>
              </div>
            </div>
          </div>

          <div className="settings-preferences-row">
            <div className="settings-preferences-row-text">
              <span className="settings-preferences-row-title">
                {t("autoRotatePets")}
              </span>
              <p className="settings-preferences-row-description">
                {t("autoRotatePetsDescription")}
              </p>
            </div>
            <div className="settings-preferences-row-control">
              <div
                className="settings-switch-row"
                onClick={() => setAutoRotatePets(!autoRotatePets)}
              >
                <Switch
                  aria-label={t("autoRotatePets")}
                  checked={autoRotatePets}
                  onCheckedChange={setAutoRotatePets}
                />
                <span
                  aria-hidden="true"
                  className="settings-switch-state"
                  data-active={autoRotatePets ? "true" : "false"}
                >
                  {t(autoRotatePets ? "switchStateOn" : "switchStateOff")}
                </span>
              </div>
            </div>
          </div>

          <div className="settings-preferences-row">
            <span className="settings-preferences-row-title">{t("size")}</span>
            <div
              className="settings-preferences-row-control pet-size-control"
              onPointerCancel={handleSizeEnd}
              onPointerDown={handleSizePointerDown}
              onPointerMove={handleSizePointerMove}
              onPointerUp={handleSizeEnd}
            >
              <Slider
                aria-label={t("size")}
                max={maxPetWindowSize}
                min={minPetWindowSize}
                onValueChange={handleSizeValueChange}
                step={1}
                value={localPetWindowSize}
              />
            </div>
          </div>

          <div className="settings-preferences-row">
            <p className="settings-preferences-row-description">
              {t("resetPositionDescription")}
            </p>
            <div className="settings-preferences-row-control">
              <Button
                disabled={resetting}
                onClick={() => void handleResetPosition()}
                size="sm"
                type="button"
                variant="outline"
              >
                <RotateCcw aria-hidden="true" />
                {t("resetPosition")}
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="settings-preferences-group">
        <header className="settings-preferences-group-header">
          {t("petInteractionsHeading")}
        </header>
        <div className="settings-preferences-rows">
          <div className="settings-preferences-row">
            <div className="settings-preferences-row-text">
              <span className="settings-preferences-row-title">
                {t("enableClickSounds")}
              </span>
            </div>
            <div className="settings-preferences-row-control">
              <div className="settings-sound-controls">
                <SettingsSoundPackSelect
                  soundPacks={soundPacks}
                  currentSoundPackId={currentSoundPackId}
                  selectSoundPack={selectSoundPack}
                  t={t}
                />
                <span
                  aria-hidden="true"
                  className="settings-sound-controls-separator"
                />
                <div
                  className="settings-switch-row"
                  onClick={() => setEnableClickSounds(!petInteractions.enableClickSounds)}
                >
                  <Switch
                    aria-label={t("enableClickSounds")}
                    checked={petInteractions.enableClickSounds}
                    onCheckedChange={setEnableClickSounds}
                  />
                  <span
                    aria-hidden="true"
                    className="settings-switch-state"
                    data-active={petInteractions.enableClickSounds ? "true" : "false"}
                  >
                    {t(petInteractions.enableClickSounds ? "switchStateOn" : "switchStateOff")}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="settings-preferences-row">
            <span
              className="settings-preferences-row-title"
              id="interaction-cooldown-label"
            >
              {t("interactionCooldown")}
            </span>
            <div className="settings-preferences-row-control">
              <RadioGroup
                aria-labelledby="interaction-cooldown-label"
                onValueChange={(value) =>
                  setPetInteractions({ ...petInteractions, cooldownStyle: value as CooldownStyle })
                }
                options={[
                  { label: t("interactionCooldownShort"), value: "short" },
                  { label: t("interactionCooldownNormal"), value: "normal" },
                  { label: t("interactionCooldownLazy"), value: "lazy" },
                ]}
                value={petInteractions.cooldownStyle}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="settings-preferences-group">
        <header className="settings-preferences-group-header">
          {t("systemHeading")}
        </header>
        <div className="settings-preferences-rows">
          <div className="settings-preferences-row">
            <div className="settings-preferences-row-text">
              <span className="settings-preferences-row-title">
                {t("launchAtStartup")}
              </span>
              <p className="settings-preferences-row-description">
                {t("launchAtStartupDescription")}
              </p>
            </div>
            <div className="settings-preferences-row-control">
              <div
                className="settings-switch-row"
                data-disabled={autostartBusy ? "true" : undefined}
                onClick={() => void handleToggleAutostart(!autostartEnabled)}
              >
                <Switch
                  aria-label={t("launchAtStartup")}
                  checked={autostartEnabled}
                  disabled={autostartBusy}
                  onCheckedChange={(checked) => void handleToggleAutostart(checked)}
                />
                <span
                  aria-hidden="true"
                  className="settings-switch-state"
                  data-active={autostartEnabled ? "true" : "false"}
                >
                  {t(autostartEnabled ? "switchStateOn" : "switchStateOff")}
                </span>
              </div>
            </div>
          </div>

          <div className="settings-preferences-row">
            <span
              className="settings-preferences-row-title"
              id="language-label"
            >
              {t("language")}
            </span>
            <div className="settings-preferences-row-control">
              <RadioGroup
                aria-labelledby="language-label"
                className="language-radio"
                onValueChange={(value) =>
                  setLocalePreference(value as LocalePreference)
                }
                options={[
                  { label: t("english"), value: "en-US" },
                  { label: t("zhCn"), value: "zh-CN" },
                ]}
                value={locale === "zh-CN" ? "zh-CN" : "en-US"}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
