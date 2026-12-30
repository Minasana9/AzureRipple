import { convertFileSrc } from "@tauri-apps/api/core";
import {
  Check,
  FolderOpen,
  Music,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import type { PetCustomSoundProfile } from "../hooks/usePetCustomSounds";
import type { PetSounds, PetSummary } from "../lib/appTypes";
import {
  PET_CUSTOM_SOUND_SLOTS,
  resolveBuiltInSoundPath,
} from "../lib/petCustomSoundSlots";
import type { PetCustomSoundSlotKey } from "../lib/petCustomSoundSlots";
import { PetSprite } from "./PetSprite";
import { Button } from "./ui/button";
import { Slider } from "./ui/slider";
import { Switch } from "./ui/switch";

export type SettingsPetSoundDrawerProps = {
  open: boolean;
  pet: PetSummary | null;
  profile: PetCustomSoundProfile | undefined;
  builtInSounds?: PetSounds;
  busySlot: string | null;
  isZh: boolean;
  onClose: () => void;
  onSetEnabled: (petId: string, enabled: boolean) => Promise<{ errorMessage: string | null }>;
  onPickSlot: (
    petId: string,
    slot: string,
  ) => Promise<{ imported: boolean; errorMessage: string | null }>;
  onSetVolume: (
    petId: string,
    slot: string,
    volume: number,
  ) => Promise<{ errorMessage: string | null }>;
  onResetSlot: (petId: string, slot: string) => Promise<{ errorMessage: string | null }>;
  onResetAll: (petId: string) => Promise<{ errorMessage: string | null }>;
};

const AVATAR_COMPOSED = {
  bodySpriteRow: "idle" as const,
  emotionOverlay: null,
  dragging: false,
};

export function SettingsPetSoundDrawer({
  open,
  pet,
  profile,
  builtInSounds,
  busySlot,
  isZh,
  onClose,
  onSetEnabled,
  onPickSlot,
  onSetVolume,
  onResetSlot,
  onResetAll,
}: SettingsPetSoundDrawerProps) {
  const [expandedVolumeSlot, setExpandedVolumeSlot] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [savedPulse, setSavedPulse] = useState(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  const stopPreview = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopPreview();
      setExpandedVolumeSlot(null);
      setConfirmResetAll(false);
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      stopPreview();
    };
  }, [open, onClose]);

  useEffect(() => {
    setExpandedVolumeSlot(null);
    setConfirmResetAll(false);
    stopPreview();
  }, [pet?.id]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      stopPreview();
    };
  }, []);

  const flashSaved = () => {
    setSavedPulse(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      savedTimerRef.current = null;
      setSavedPulse(false);
    }, 1800);
  };

  if (!open || !pet) {
    return null;
  }

  const enabled = profile?.enabled ?? true;
  const slots = profile?.slots ?? {};
  const configuredCount = Object.keys(slots).length;

  const handleToggleEnabled = async (next: boolean) => {
    const res = await onSetEnabled(pet.id, next);
    if (res.errorMessage) {
      toast.error(res.errorMessage);
    } else {
      flashSaved();
    }
  };

  const handlePickSlot = async (slotKey: PetCustomSoundSlotKey) => {
    const res = await onPickSlot(pet.id, slotKey);
    if (res.errorMessage) {
      toast.error(res.errorMessage);
    } else if (res.imported) {
      flashSaved();
    }
  };

  const handleVolumeChange = (slotKey: PetCustomSoundSlotKey, nextVol: number) => {
    void onSetVolume(pet.id, slotKey, nextVol).then((res) => {
      if (res.errorMessage) {
        toast.error(res.errorMessage);
      } else {
        flashSaved();
      }
    });
  };

  const handleResetSlot = async (slotKey: PetCustomSoundSlotKey) => {
    const res = await onResetSlot(pet.id, slotKey);
    if (res.errorMessage) {
      toast.error(res.errorMessage);
    } else {
      if (expandedVolumeSlot === slotKey) {
        setExpandedVolumeSlot(null);
      }
      flashSaved();
    }
  };

  const handleResetAllClick = async () => {
    if (!confirmResetAll) {
      setConfirmResetAll(true);
      return;
    }
    const res = await onResetAll(pet.id);
    setConfirmResetAll(false);
    if (res.errorMessage) {
      toast.error(res.errorMessage);
    } else {
      setExpandedVolumeSlot(null);
      flashSaved();
      toast.success(isZh ? "已恢复全部默认音效" : "Restored all default sounds");
    }
  };

  const handlePreviewSlot = (slotKey: PetCustomSoundSlotKey, defaultVolumePct: number) => {
    stopPreview();
    const customSlot = slots[slotKey];
    const useCustom = enabled && Boolean(customSlot?.filePath);
    const rawPath = useCustom
      ? customSlot.filePath
      : resolveBuiltInSoundPath(slotKey, builtInSounds);
    if (!rawPath) {
      toast.info(
        isZh ? "该动作未配置音频，请先导入" : "No audio configured for this action yet",
      );
      return;
    }
    const vol = useCustom
      ? Math.max(0, Math.min(1, customSlot.volume / 100))
      : Math.max(0, Math.min(1, defaultVolumePct / 100));
    const audio = new Audio(convertFileSrc(rawPath));
    audio.volume = vol;
    previewAudioRef.current = audio;
    void audio.play().catch((err: unknown) => {
      toast.error(err instanceof Error ? err.message : String(err));
    });
  };

  return (
    <div
      className="pet-sound-drawer-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <aside
        aria-label={
          isZh
            ? `${pet.displayName} - 音效自定义`
            : `${pet.displayName} - Custom Sounds`
        }
        aria-modal="true"
        className="pet-sound-drawer-panel"
        data-testid="pet-sound-drawer"
        role="dialog"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Top Header */}
        <header className="pet-sound-drawer-header">
          <div className="pet-sound-drawer-identity">
            <span className="pet-sound-drawer-avatar" aria-hidden="true">
              <PetSprite
                animated={false}
                composed={AVATAR_COMPOSED}
                pet={pet}
                scale={Math.min(36 / pet.frameWidth, 36 / pet.frameHeight)}
              />
            </span>
            <div className="pet-sound-drawer-title-group">
              <h3 className="pet-sound-drawer-title">
                {pet.displayName} - {isZh ? "音效自定义" : "Custom Sounds"}
              </h3>
              <span className="pet-sound-drawer-subtitle">
                {configuredCount > 0
                  ? isZh
                    ? `已自定义 ${configuredCount} 项音效`
                    : `${configuredCount} custom sound(s) active`
                  : isZh
                    ? "当前使用内置默认音效"
                    : "Using built-in default sounds"}
              </span>
            </div>
          </div>
          <button
            aria-label={isZh ? "关闭音效抽屉" : "Close sound drawer"}
            className="pet-sound-drawer-close"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" />
          </button>
        </header>

        {/* Master Toggle Row */}
        <div className="pet-sound-drawer-master">
          <div className="pet-sound-drawer-master-text">
            <span className="pet-sound-drawer-master-title">
              <Music aria-hidden="true" />
              {isZh ? "启用自定义音效" : "Enable Custom Sounds"}
            </span>
            <span className="pet-sound-drawer-master-hint">
              {isZh
                ? "关闭后自动回退默认音效，已导入文件会保留"
                : "Falls back to defaults when off; imported files are kept"}
            </span>
          </div>
          <div
            className="settings-switch-row"
            onClick={() => void handleToggleEnabled(!enabled)}
          >
            <Switch
              aria-label={isZh ? "启用自定义音效" : "Enable Custom Sounds"}
              checked={enabled}
              onCheckedChange={(checked) => void handleToggleEnabled(checked)}
            />
            <span
              aria-hidden="true"
              className="settings-switch-state"
              data-active={enabled ? "true" : "false"}
            >
              {enabled
                ? isZh
                  ? "已开启"
                  : "On"
                : isZh
                  ? "已关闭"
                  : "Off"}
            </span>
          </div>
        </div>

        {/* Scrollable Per-Action Sound Cards */}
        <div className="pet-sound-drawer-list">
          {PET_CUSTOM_SOUND_SLOTS.map((spec, idx) => {
            const custom = slots[spec.key];
            const hasCustom = Boolean(custom?.filePath);
            const builtInPath = resolveBuiltInSoundPath(spec.key, builtInSounds);
            const canPreview = (enabled && hasCustom) || Boolean(builtInPath);
            const isVolumeOpen = expandedVolumeSlot === spec.key;
            const isBusy = busySlot === spec.key;
            const currentVol = custom?.volume ?? spec.defaultVolumePct;

            return (
              <div
                className="pet-sound-slot-card"
                data-customized={hasCustom ? "true" : "false"}
                key={spec.key}
              >
                <div className="pet-sound-slot-top">
                  <div className="pet-sound-slot-meta">
                    <span className="pet-sound-slot-name">
                      {idx + 1}. {isZh ? spec.labelZh : spec.labelEn}
                    </span>
                    <span
                      className="pet-sound-slot-file"
                      data-unset={!hasCustom && !spec.hasBuiltInDefault ? "true" : "false"}
                      title={custom?.fileName}
                    >
                      {hasCustom
                        ? custom.fileName
                        : spec.hasBuiltInDefault
                          ? isZh
                            ? "默认音效"
                            : "Default sound"
                          : isZh
                            ? "[未设置，点击导入]"
                            : "[Not set, click import]"}
                    </span>
                  </div>
                  {hasCustom ? (
                    <span className="pet-sound-slot-vol-badge">
                      {currentVol}%
                    </span>
                  ) : null}
                </div>

                <div className="pet-sound-slot-actions">
                  <button
                    className="pet-sound-slot-btn"
                    disabled={!canPreview}
                    onClick={() => handlePreviewSlot(spec.key, spec.defaultVolumePct)}
                    type="button"
                  >
                    <Play aria-hidden="true" />
                    <span>{isZh ? "试听" : "Play"}</span>
                  </button>
                  <button
                    className="pet-sound-slot-btn pet-sound-slot-btn-accent"
                    disabled={isBusy}
                    onClick={() => void handlePickSlot(spec.key)}
                    type="button"
                  >
                    <FolderOpen aria-hidden="true" />
                    <span>
                      {isBusy
                        ? isZh
                          ? "导入中…"
                          : "Importing…"
                        : hasCustom || spec.hasBuiltInDefault
                          ? isZh
                            ? "更换"
                            : "Replace"
                          : isZh
                            ? "导入"
                            : "Import"}
                    </span>
                  </button>
                  <button
                    className="pet-sound-slot-btn"
                    data-active={isVolumeOpen ? "true" : "false"}
                    disabled={!hasCustom}
                    onClick={() =>
                      setExpandedVolumeSlot(isVolumeOpen ? null : spec.key)
                    }
                    title={
                      hasCustom
                        ? isZh
                          ? "调节音量"
                          : "Adjust volume"
                        : isZh
                          ? "导入自定义音频后可单独调节音量"
                          : "Import custom audio to adjust volume"
                    }
                    type="button"
                  >
                    <SlidersHorizontal aria-hidden="true" />
                    <span>{isZh ? "音量" : "Vol"}</span>
                  </button>
                  <button
                    className="pet-sound-slot-btn"
                    disabled={!hasCustom}
                    onClick={() => void handleResetSlot(spec.key)}
                    type="button"
                  >
                    <RotateCcw aria-hidden="true" />
                    <span>{isZh ? "重置" : "Reset"}</span>
                  </button>
                </div>

                {isVolumeOpen && hasCustom ? (
                  <div className="pet-sound-slot-volume-bar">
                    <Volume2 aria-hidden="true" />
                    <Slider
                      aria-label={
                        isZh
                          ? `${spec.labelZh} 音量`
                          : `${spec.labelEn} volume`
                      }
                      max={100}
                      min={0}
                      onValueChange={(val) => handleVolumeChange(spec.key, val)}
                      step={1}
                      value={currentVol}
                    />
                    <span className="pet-sound-slot-volume-num">
                      {currentVol}%
                    </span>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Sticky Footer */}
        <footer className="pet-sound-drawer-footer">
          <Button
            className={confirmResetAll ? "pet-sound-reset-confirm" : undefined}
            disabled={configuredCount === 0}
            onClick={() => void handleResetAllClick()}
            size="sm"
            type="button"
            variant="outline"
          >
            <RotateCcw aria-hidden="true" />
            {confirmResetAll
              ? isZh
                ? "确认恢复全部默认？"
                : "Confirm Reset All?"
              : isZh
                ? "恢复全部默认"
                : "Reset All"}
          </Button>
          <div className="pet-sound-drawer-footer-right">
            <span
              className="pet-sound-drawer-saved"
              data-visible={savedPulse ? "true" : "false"}
            >
              <Check aria-hidden="true" />
              {isZh ? "已自动保存" : "Auto-saved"}
            </span>
            <Button
              className="pet-sound-drawer-done-btn"
              onClick={onClose}
              size="sm"
              type="button"
            >
              {isZh ? "完成" : "Done"}
            </Button>
          </div>
        </footer>
      </aside>
    </div>
  );
}
