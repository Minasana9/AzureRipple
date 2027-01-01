import { useDesktopExploration } from "./hooks/useDesktopExploration";
import { defaultExploration } from "./lib/exploration";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { Package } from "lucide-react";
import type {
  CSSProperties,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ErrorView, LoadingView } from "./components/AppShell";
import { PetFileShelfPopover } from "./components/PetFileShelfPopover";
import { PetHoverStatsBubble } from "./components/PetHoverStatsBubble";
import { PetLivingEffects } from "./components/PetLivingEffects";
import { PetSprite } from "./components/PetSprite";
import type { LivingFrameOverride } from "./components/PetSprite";
import { PetTypingDesk } from "./components/PetTypingDesk";
import { Toaster } from "./components/ui/sonner";
import { useLayeredPetState } from "./hooks/useLayeredPetState";
import { useLivingPetSense } from "./hooks/useLivingPetSense";
import { usePetStartupAnimation } from "./hooks/usePetStartupAnimation";
import {
  useAppState,
  usePetVisible,
  useLoadState,
  useLocale,
  usePetInteractions,
  usePetWindowSize,
  useSelectedSoundPack,
  useSelectedPet,
} from "./hooks/useAppStore";
import {
  openSettingsWindow,
  reloadAppStore,
  setPetVisible as setPetVisibleCommand,
} from "./lib/appCommands";
import { usePetContextMenu } from "./hooks/usePetContextMenu";
import { useDailyUpdateReminder } from "./hooks/useDailyUpdateReminder";
import { usePetCustomSounds } from "./hooks/usePetCustomSounds";
import { usePetFileShelf } from "./hooks/usePetFileShelf";
import {
  applyPlayfulOverride,
  usePetPlayfulBehavior,
} from "./hooks/usePetPlayfulBehavior";
import { usePetParade } from "./hooks/usePetParade";
import { usePetRelaySwitch } from "./hooks/usePetRelaySwitch";
import { usePetSounds } from "./hooks/usePetSounds";
import { createTranslator } from "./lib/i18n";
import { getPetActionConfig } from "./lib/petActionConfigs";
import { PET_ACTION_PREVIEW_ITEMS } from "./lib/petPlayfulConfig";
import type { PetWindowSize } from "./lib/appTypes";
import {
  defaultPetWindowSize,
  maxPetWindowLogicalDimensions,
  petWindowPadding,
  petWindowScaleFromSize,
  petWindowSizeSliderDragEvent,
  petWindowSizeSliderResizeDelayMs,
  petWindowStackContentSize,
  resizeCurrentPetWindowFromCenter,
  resizeCurrentPetWindowToResetPosition,
} from "./lib/petWindowUi";
import type { PetWindowSizeSliderDragPayload } from "./lib/petWindowUi";

const PET_FIXED_STAGE_SIZE = { width: 420, height: 480 } as const;

const runContextMenuCommand = async (
  command: Promise<{ errorMessage: string | null }>,
) => {
  const { errorMessage } = await command;
  if (errorMessage) toast.error(errorMessage);
};

export function PetWindow() {
  const loadState = useLoadState();
  const appState = useAppState();
  const selectedPet = useSelectedPet();
  const installedPets = appState?.pets ?? [];
  const selectedSoundPack = useSelectedSoundPack();
  const petInteractions = usePetInteractions();
  const soundEnabled = petInteractions.enableClickSounds;
  const petWindowSize = usePetWindowSize();
  const locale = useLocale();
  const t = createTranslator(locale);

  const customSounds = usePetCustomSounds();
  useDailyUpdateReminder(loadState.status === "ready" && appState !== null);
  const activeCustomSoundProfile = selectedPet
    ? customSounds.profiles[selectedPet.id] ?? null
    : null;

  const {
    playUiSound,
    playInteractionSound,
    playAgentSound,
    playRapidPokeEasterEgg,
    playTypingCustomSound,
    stopAllSounds,
  } = usePetSounds({
    enabled: soundEnabled,
    sounds: selectedSoundPack?.sounds,
    petSlug: selectedPet?.slug,
    customProfile: activeCustomSoundProfile,
  });
  const rapidPokeTimestampsRef = useRef<number[]>([]);
  const selectedPetIdRef = useRef<string | null>(null);
  const selectedSoundPackIdRef = useRef<string | null>(null);
  // macOS NSPanel does not always deliver contextmenu to the webview; long-press
  // is a fallback path that opens the same native menu below the pet.
  // We require __TAURI__ to be present so this path does not activate under
  // bare Playwright (which may report a Mac UA on Apple-silicon CI hosts).
  const isMac =
    typeof navigator !== "undefined" &&
    /Mac/i.test(navigator.userAgent) &&
    typeof (window as { __TAURI__?: unknown }).__TAURI__ !== "undefined";
  const initialContentResizeAnchorReleaseMs = 250;
  const openPetContextMenuRef = useRef<() => void>(() => undefined);
  const { layers, composed, bindInput, bindMotion, notifyFailed, wasDraggingRecently } = useLayeredPetState({
    onLongPress: isMac ? () => openPetContextMenuRef.current() : undefined,
    onInteractionSound: playInteractionSound,
  });
  const startup = usePetStartupAnimation({
    enabled: petInteractions.enableStartupAnimation,
    selectedPetId: selectedPet?.id ?? null,
    selectedSoundPackId: selectedSoundPack?.id ?? null,
    onInteractionSound: playInteractionSound,
    onAgentSound: playAgentSound,
  });
  const [fullscreenHidden, setFullscreenHidden] = useState(false);
  const [fullscreenPeeking, setFullscreenPeeking] = useState(false);

  const prevFullscreenPeekingRef = useRef(false);
  useEffect(() => {
    if (!prevFullscreenPeekingRef.current && fullscreenPeeking) {
      playAgentSound("inspecting");
    }
    prevFullscreenPeekingRef.current = fullscreenPeeking;
  }, [fullscreenPeeking, playAgentSound]);

  // If the user drags the pet out from the fullscreen peek edge, straighten immediately
  // and tell Rust not to pull it back to the edge for this fullscreen session.
  useEffect(() => {
    if (composed.dragging && fullscreenPeeking) {
      setFullscreenPeeking(false);
      void invoke("dismiss_fullscreen_peek").catch(() => undefined);
    }
  }, [composed.dragging, fullscreenPeeking]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    void listen<boolean | { hidden?: boolean; peeking?: boolean }>(
      "azureripple-fullscreen-peek",
      (event) => {
        const payload = event.payload;
        if (typeof payload === "boolean") {
          setFullscreenHidden(payload);
          setFullscreenPeeking(false);
        } else if (payload && typeof payload === "object") {
          setFullscreenHidden(Boolean(payload.hidden));
          setFullscreenPeeking(Boolean(payload.peeking));
        }
      },
    ).then((cleanup) => {
      if (disposed) cleanup();
      else unlisten = cleanup;
    });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const isZhLocale = locale?.toLowerCase().startsWith("zh") ?? true;
  const living = useLivingPetSense({ dragging: composed.dragging });
  const fileShelf = usePetFileShelf({
    isZh: isZhLocale,
    onCatchSound: () => playUiSound("fileShelf"),
  });

  // Tiered sound triggers for Ctrl+C, Ctrl+V, System Mute, TWICE Cheer, Sleepy, and optional Typing custom sound
  const prevCopySeqRef = useRef(living.copySeq);
  const prevPasteSeqRef = useRef(living.pasteSeq);
  const prevTypingSeqRef = useRef(living.typingPulseSeq);
  const prevSystemMutedRef = useRef<boolean | null>(null);
  const prevLivingStateRef = useRef(living.state);

  useEffect(() => {
    if (living.typingPulseSeq > prevTypingSeqRef.current) {
      playTypingCustomSound();
    }
    prevTypingSeqRef.current = living.typingPulseSeq;
  }, [living.typingPulseSeq, playTypingCustomSound]);

  useEffect(() => {
    if (living.copySeq > prevCopySeqRef.current) {
      playUiSound("copy");
    }
    prevCopySeqRef.current = living.copySeq;
  }, [living.copySeq, playUiSound]);

  useEffect(() => {
    if (living.pasteSeq > prevPasteSeqRef.current) {
      playUiSound("paste");
    }
    prevPasteSeqRef.current = living.pasteSeq;
  }, [living.pasteSeq, playUiSound]);

  useEffect(() => {
    if (
      prevSystemMutedRef.current !== null &&
      prevSystemMutedRef.current !== living.isMuted
    ) {
      playUiSound("muteToggle");
    }
    prevSystemMutedRef.current = living.isMuted;
  }, [living.isMuted, playUiSound]);

  useEffect(() => {
    if (prevLivingStateRef.current !== living.state) {
      if (living.state === "music_twice") {
        playAgentSound("celebrating", "musicTwice");
      } else if (living.state === "sleepy") {
        playAgentSound("thinking", "sleep");
      }
    }
    prevLivingStateRef.current = living.state;
  }, [living.state, playAgentSound]);
  const relay = usePetRelaySwitch({
    autoRotateEnabled: Boolean(petInteractions.autoRotatePets),
    pets: installedPets,
    currentPetId: selectedPet?.id ?? null,
    canAutoRotate:
      !composed.dragging &&
      !fullscreenHidden &&
      !fullscreenPeeking &&
      !fileShelf.shelfOpen &&
      startup.composedOverride === null &&
      fileShelf.phase !== "drag_over" &&
      fileShelf.phase !== "catch",
    onInteractionSound: playInteractionSound,
    onAgentSound: playAgentSound,
  });
  const hideAllMessages = startup.hideMessages || relay.hideMessages;
  const playful = usePetPlayfulBehavior({
    hasPet: selectedPet !== null,
    agentActive:
      relay.isRelaying ||
      fileShelf.phase === "drag_over" ||
      fileShelf.phase === "catch" ||
      living.state !== "idle",
    dragging: composed.dragging,
    inputIdle: layers.input.kind === "idle",
    startupActive: startup.composedOverride !== null || relay.isRelaying,
  });
  const displayedPlayfulBubble = !hideAllMessages
    ? fileShelf.catchBubble ?? playful.bubbleText
    : null;
  const baseComposed =
    startup.composedOverride ??
    relay.composedOverride ??
    applyPlayfulOverride(
      composed,
      relay.isRelaying ||
        fileShelf.phase === "drag_over" ||
        fileShelf.phase === "catch" ||
        living.state === "typing" ||
        living.state === "copy" ||
        living.state === "paste" ||
        living.state === "music_twice",
      playful.override,
    );

  const activeCustomAnimation =
    !composed.dragging &&
    !startup.composedOverride &&
    !relay.composedOverride
      ? fileShelf.phase === "catch"
        ? selectedPet?.customActions?.catch ?? null
        : fileShelf.phase === "holding" &&
            layers.input.kind === "idle" &&
            playful.override === null
          ? selectedPet?.customActions?.holding ?? null
          : null
      : null;

  const displayedComposed =
    !composed.dragging && !startup.composedOverride && !relay.composedOverride
      ? fileShelf.phase === "drag_over"
        ? {
            bodySpriteRow: "waving" as const,
            emotionOverlay: "sparkle" as const,
            dragging: false,
          }
        : fileShelf.phase === "catch"
          ? {
              bodySpriteRow: "jumping" as const,
              emotionOverlay: "sparkle" as const,
              dragging: false,
            }
          : baseComposed
      : baseComposed;

  const stackRef = useRef<HTMLDivElement | null>(null);
  const sliderDraggingRef = useRef(false);
  const sliderExpandedRef = useRef(false);
  const isDraggingRef = useRef(false);
  isDraggingRef.current = composed.dragging;
  const initialContentResizePendingRef = useRef(true);
  const initialContentResizeReleaseTimerRef = useRef<number | null>(null);
  const startupHadOverrideRef = useRef(false);
  if (startup.hideMessages) {
    // Capture the fact that the startup slide-in actually ran (vs. the
    // disabled / reduced-motion paths that go straight to complete). We use
    // this below to skip the first reset-position resize, which would
    // otherwise teleport the pet leftward when the stack grows to include
    // agent messages.
    startupHadOverrideRef.current = true;
  }
  const resizeTimerRef = useRef<number | null>(null);
  const sliderScaleReleaseTimerRef = useRef<number | null>(null);
  const petWindowSizeRef = useRef(defaultPetWindowSize);
  const displayedPetScaleRef = useRef(petWindowScaleFromSize(defaultPetWindowSize));
  const [viewportSize, setViewportSize] = useState(() => ({
    height: window.innerHeight,
    width: window.innerWidth,
  }));
  const [sliderScaleLock, setSliderScaleLock] = useState<{
    startScale: number;
    startSize: PetWindowSize;
  } | null>(null);
  const [sliderPreviewSize, setSliderPreviewSize] = useState<PetWindowSize | null>(null);
  const [sliderResizing, setSliderResizing] = useState(false);
  const selectedPetRef = useRef(selectedPet);
  selectedPetRef.current = selectedPet;

  const { openMenu: openPetContextMenu } = usePetContextMenu({
    labels: {
      openSettings: t("contextMenuOpenSettings"),
      hidePet: t("contextMenuHidePet"),
      previewActions: t("contextMenuPreviewActions"),
      previewAuto: t("contextMenuPreviewAuto"),
      previewItems: PET_ACTION_PREVIEW_ITEMS.map((item) => ({
        id: item.id,
        label: isZhLocale ? item.labelZh : item.labelEn,
      })),
    },
    onOpenSettings: () => {
      void runContextMenuCommand(openSettingsWindow());
    },
    onHidePet: () => {
      void runContextMenuCommand(setPetVisibleCommand(false));
    },
    onToggleFileShelf: () => {
      fileShelf.toggleShelf();
    },
    onSwitchPet: (petId) => {
      const target = installedPets.find((pet) => pet.id === petId);
      if (target) {
        fileShelf.closeShelf();
        void relay.switchPetWithRelay(target);
      }
    },
    onPreviewAction: (stateId) => {
      playful.previewAction(stateId);
    },
    onPopupFailed: notifyFailed,
  });
  const isWindowsRuntime =
    typeof window !== "undefined" &&
    "__TAURI_INTERNALS__" in window &&
    /windows/i.test(navigator.userAgent);
  const winStageInitializedRef = useRef(false);

  const effectivePetWindowSize = sliderPreviewSize ?? petWindowSize;
  const configuredPetScale = petWindowScaleFromSize(effectivePetWindowSize);
  const hasOverlayAbovePet =
    Boolean(displayedPlayfulBubble) || (fileShelf.shelfOpen && !hideAllMessages);
  const fitPetScale =
    selectedPet && !isWindowsRuntime && !hasOverlayAbovePet && !sliderResizing
      ? Math.max(
          0.01,
          Math.min(
            configuredPetScale,
            (viewportSize.width - petWindowPadding) / selectedPet.frameWidth,
            (viewportSize.height - petWindowPadding) / selectedPet.frameHeight,
          ),
        )
      : configuredPetScale;
  const petScale =
    sliderScaleLock && effectivePetWindowSize === sliderScaleLock.startSize
      ? sliderScaleLock.startScale
      : fitPetScale;

  const visible = usePetVisible();
  const available = visible && !sliderResizing && !composed.dragging && !fullscreenHidden &&
      !fullscreenPeeking && !fileShelf.shelfOpen && !relay.isRelaying &&
      !startup.composedOverride && fileShelf.phase !== "drag_over" && fileShelf.phase !== "catch";
  const parading = usePetParade(selectedPet?.id, petInteractions.petParade ?? true, available);
  const exploring = useDesktopExploration(
    isWindowsRuntime && available && !parading && selectedPet?.builtIn ? selectedPet.id : undefined,
    (selectedPet?.frameHeight ?? 208) * petScale,
    petInteractions.exploration ?? defaultExploration,
  );
  const onStage = parading || exploring.active;

  const resizeToStack = (
    anchor: "center" | "bottom" | "resetPosition" = "bottom",
  ) => {
    if (sliderDraggingRef.current || isDraggingRef.current || !stackRef.current) {
      return Promise.resolve();
    }
    if (isWindowsRuntime) {
      return anchor === "resetPosition"
        ? resizeCurrentPetWindowToResetPosition(PET_FIXED_STAGE_SIZE)
        : resizeCurrentPetWindowFromCenter(
            PET_FIXED_STAGE_SIZE,
            () => isDraggingRef.current || sliderDraggingRef.current,
            "bottom",
          );
    }
    const nextSize = petWindowStackContentSize(stackRef.current);
    return anchor === "resetPosition"
      ? resizeCurrentPetWindowToResetPosition(nextSize)
      : resizeCurrentPetWindowFromCenter(
          nextSize,
          () => isDraggingRef.current || sliderDraggingRef.current,
          anchor,
        );
  };

  const petMenuAnchor = () =>
    stackRef.current?.querySelector<HTMLElement>(".pet-sprite-frame") ?? stackRef.current;

  const openPetContextMenuBelowPet = () => {
    void openPetContextMenu(petMenuAnchor());
  };

  useEffect(() => {
    petWindowSizeRef.current = petWindowSize;
    displayedPetScaleRef.current = petScale;
  }, [petScale, petWindowSize]);

  useEffect(() => {
    const selectedPetId = selectedPet?.id ?? null;
    const previousPetId = selectedPetIdRef.current;
    const selectedPetChanged = previousPetId !== selectedPetId;
    // Only the "was a real id, is now a different real id" transition counts
    // as a user-driven switch. The initial null → ready transition is just
    // startup state settling; stopAllSounds() here would silence the startup
    // wheee that usePetStartupAnimation just kicked off in the effect chain
    // immediately above this one.
    const selectedPetUserSwitch =
      previousPetId !== null && selectedPetChanged;
    selectedPetIdRef.current = selectedPetId;

    const selectedSoundPackId = selectedSoundPack?.id ?? null;
    const previousSoundPackId = selectedSoundPackIdRef.current;
    const selectedSoundPackChanged = previousSoundPackId !== selectedSoundPackId;
    const selectedSoundPackUserSwitch =
      previousSoundPackId !== null && selectedSoundPackChanged;
    selectedSoundPackIdRef.current = selectedSoundPackId;

    if (selectedPetUserSwitch || selectedSoundPackUserSwitch) {
      stopAllSounds();
    }
  }, [
    selectedSoundPack?.id,
    selectedPet?.id,
    stopAllSounds,
  ]);

  useEffect(() => {
    if (hideAllMessages || composed.dragging) {
      return;
    }

    // On Windows runtime, expand the transparent stage ONCE to PET_FIXED_STAGE_SIZE
    // (300x460 bottom-anchored) and NEVER call SetWindowPos again when opening/closing
    // the file shelf or bubbles. This completely eliminates DWM/WebView2 resize ghosting!
    if (isWindowsRuntime && winStageInitializedRef.current) {
      return;
    }

    // Preserve the bottom-right placement the Rust slide-in landed on.
    // A reset-position resize here would setSize() to the new stack content
    // size (now including agent messages) and shift window-left to keep the
    // right edge against the monitor, visually nudging the centered pet to
    // the left. After this single skip, later resizes use the "bottom"
    // anchor and stay stable.
    if (
      startupHadOverrideRef.current &&
      initialContentResizePendingRef.current
    ) {
      initialContentResizePendingRef.current = false;
      startupHadOverrideRef.current = false;
      if (isWindowsRuntime) {
        winStageInitializedRef.current = true;
        void resizeToStack("bottom");
      }
      return;
    }

    const animationFrame = window.requestAnimationFrame(() => {
      const anchor =
        initialContentResizePendingRef.current && stackRef.current
          ? "resetPosition"
          : "bottom";
      if (anchor === "resetPosition" && initialContentResizeReleaseTimerRef.current === null) {
        initialContentResizeReleaseTimerRef.current = window.setTimeout(() => {
          initialContentResizePendingRef.current = false;
          initialContentResizeReleaseTimerRef.current = null;
        }, initialContentResizeAnchorReleaseMs);
      }
      if (isWindowsRuntime) {
        winStageInitializedRef.current = true;
      }
      void resizeToStack(anchor);
    });
    return () => window.cancelAnimationFrame(animationFrame);
  }, [
    isWindowsRuntime,
    selectedPet?.id,
    petScale,
    displayedPlayfulBubble,
    fileShelf.shelfOpen,
    fileShelf.items.length,
    hideAllMessages,
    composed.dragging,
    viewportSize.height,
    viewportSize.width,
  ]);

  // Report tight interactive hit-test rectangles to Rust on Windows so all
  // transparent space outside the character body & open popovers is click-through.
  useEffect(() => {
    if (!isWindowsRuntime) return;
    if (onStage) {
      void invoke("set_pet_hit_rects", { rects: [] }).catch(() => undefined);
      return;
    }
    const SyncRects = () => {
      const root = stackRef.current;
      if (!root) return;
      const rects: Array<{
        x: number;
        y: number;
        width: number;
        height: number;
        expandOnExternalDrag?: boolean;
      }> = [];

      const spriteEl = root.querySelector<HTMLElement>(".pet-sprite-frame");
      if (spriteEl) {
        const r = spriteEl.getBoundingClientRect();
        // Inset transparent sprite margins (~16% L/R, ~12% top, ~4% bottom)
        // so grab cursor and clicks only trigger on the actual character body!
        const insetX = r.width * 0.16;
        const insetTop = r.height * 0.12;
        const insetBottom = r.height * 0.04;
        rects.push({
          x: Math.round(r.left + insetX),
          y: Math.round(r.top + insetTop),
          width: Math.max(24, Math.round(r.width - insetX * 2)),
          height: Math.max(24, Math.round(r.height - insetTop - insetBottom)),
          expandOnExternalDrag: true,
        });
      }

      const badgeEl = root.querySelector<HTMLElement>(".pet-shelf-badge");
      if (badgeEl) {
        const r = badgeEl.getBoundingClientRect();
        rects.push({
          x: Math.round(r.left - 3),
          y: Math.round(r.top - 3),
          width: Math.round(r.width + 6),
          height: Math.round(r.height + 6),
        });
      }

      const shelfEl = root.querySelector<HTMLElement>(".pet-shelf-popover");
      if (shelfEl) {
        const r = shelfEl.getBoundingClientRect();
        rects.push({
          x: Math.round(r.left - 6),
          y: Math.round(r.top - 6),
          width: Math.round(r.width + 12),
          height: Math.round(r.height + 14),
        });
      }

      const bubbleEl = root.querySelector<HTMLElement>(".pet-playful-bubble");
      if (bubbleEl) {
        const r = bubbleEl.getBoundingClientRect();
        rects.push({
          x: Math.round(r.left - 2),
          y: Math.round(r.top - 2),
          width: Math.round(r.width + 4),
          height: Math.round(r.height + 4),
        });
      }

      if (rects.length > 0) {
        void invoke("set_pet_hit_rects", { rects }).catch(() => undefined);
      }
    };

    const raf1 = window.requestAnimationFrame(() => {
      SyncRects();
    });
    const timer = window.setTimeout(SyncRects, 80);
    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
    };
  }, [
    isWindowsRuntime,
    onStage,
    selectedPet?.id,
    petScale,
    fileShelf.shelfOpen,
    fileShelf.items.length,
    displayedPlayfulBubble,
    hideAllMessages,
    viewportSize.width,
    viewportSize.height,
  ]);

  useEffect(() => {
    openPetContextMenuRef.current = () => {
      openPetContextMenuBelowPet();
    };
  }, [openPetContextMenu]);

  useEffect(() => {
    return () => {
      if (initialContentResizeReleaseTimerRef.current !== null) {
        window.clearTimeout(initialContentResizeReleaseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const updateViewportSize = () => {
      setViewportSize({ height: window.innerHeight, width: window.innerWidth });
    };
    window.addEventListener("resize", updateViewportSize);
    return () => window.removeEventListener("resize", updateViewportSize);
  }, []);

  useEffect(() => {
    let unlistenDrag: (() => void) | undefined;
    let disposed = false;

    void listen<PetWindowSizeSliderDragPayload>(petWindowSizeSliderDragEvent, (event) => {
      if (isWindowsRuntime) {
        if (event.payload.phase === "end") {
          sliderDraggingRef.current = false;
          setSliderPreviewSize(null);
        } else {
          sliderDraggingRef.current = true;
          if (typeof event.payload.size === "number") {
            setSliderPreviewSize(event.payload.size);
          }
        }
        return;
      }

      if (event.payload.phase === "begin") {
        sliderDraggingRef.current = true;
        sliderExpandedRef.current = false;
        if (resizeTimerRef.current !== null) {
          window.clearTimeout(resizeTimerRef.current);
          resizeTimerRef.current = null;
        }
        if (sliderScaleReleaseTimerRef.current !== null) {
          window.clearTimeout(sliderScaleReleaseTimerRef.current);
          sliderScaleReleaseTimerRef.current = null;
        }
        return;
      }

      if (event.payload.phase === "start") {
        sliderDraggingRef.current = true;
        setSliderResizing(true);
        if (!sliderExpandedRef.current) {
          sliderExpandedRef.current = true;
          setSliderScaleLock({
            startScale: displayedPetScaleRef.current,
            startSize: event.payload.size ?? petWindowSizeRef.current,
          });
          void resizeCurrentPetWindowFromCenter(
            maxPetWindowLogicalDimensions(selectedPetRef.current),
          );
        }
        if (typeof event.payload.size === "number") {
          setSliderPreviewSize(event.payload.size);
        }
        return;
      }

      if (event.payload.phase === "preview") {
        sliderDraggingRef.current = true;
        if (!sliderExpandedRef.current) {
          sliderExpandedRef.current = true;
          void resizeCurrentPetWindowFromCenter(
            maxPetWindowLogicalDimensions(selectedPetRef.current),
          );
        }
        setSliderResizing(true);
        if (typeof event.payload.size === "number") {
          setSliderScaleLock(null);
          setSliderPreviewSize(event.payload.size);
        }
        return;
      }

      sliderDraggingRef.current = false;
      if (!sliderExpandedRef.current) {
        return;
      }
      if (typeof event.payload.size === "number") {
        setSliderPreviewSize(event.payload.size);
      }
      setSliderScaleLock({
        startScale: displayedPetScaleRef.current,
        startSize: event.payload.size ?? petWindowSizeRef.current,
      });
      resizeTimerRef.current = window.setTimeout(() => {
        resizeTimerRef.current = null;
        void resizeToStack("center").finally(() => {
          sliderScaleReleaseTimerRef.current = window.setTimeout(() => {
            sliderScaleReleaseTimerRef.current = null;
            sliderExpandedRef.current = false;
            setSliderResizing(false);
            setSliderScaleLock(null);
            setSliderPreviewSize(null);
          }, 60);
        });
      }, petWindowSizeSliderResizeDelayMs);
    }).then((cleanup) => {
      if (disposed) {
        cleanup();
      } else {
        unlistenDrag = cleanup;
      }
    });

    return () => {
      disposed = true;
      unlistenDrag?.();
      if (resizeTimerRef.current !== null) {
        window.clearTimeout(resizeTimerRef.current);
      }
      if (sliderScaleReleaseTimerRef.current !== null) {
        window.clearTimeout(sliderScaleReleaseTimerRef.current);
      }
    };
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button === 0 && fullscreenPeeking) {
      setFullscreenPeeking(false);
      void invoke("dismiss_fullscreen_peek").catch(() => undefined);
    }
    motionHandlers.onPointerDown(event);
  };

  const handleContextMenu = (event: ReactMouseEvent<HTMLElement>) => {
    event.preventDefault();
    openPetContextMenuBelowPet();
  };

  if (loadState.status === "loading") {
    return <LoadingView />;
  }

  if (loadState.status === "error") {
    return (
      <ErrorView
        message={loadState.error ?? "Unknown error"}
        onRetry={() => void reloadAppStore()}
        retryLabel={t("retry")}
      />
    );
  }

  const motionHandlers = bindMotion();
  const baseInputHandlers = bindInput();
  const inputHandlers = {
    ...baseInputHandlers,
    onPointerEnter: (event: ReactPointerEvent<HTMLElement>) => {
      baseInputHandlers.onPointerEnter(event);
      living.handlePetPointerEnter();
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      baseInputHandlers.onPointerMove(event);
      living.handlePetPointerMove(event);
    },
    onPointerLeave: (event: ReactPointerEvent<HTMLElement>) => {
      baseInputHandlers.onPointerLeave(event);
      living.handlePetPointerLeave();
    },
    onClick: (event: ReactMouseEvent<HTMLElement>) => {
      if (wasDraggingRecently()) {
        return;
      }
      baseInputHandlers.onClick(event);
      living.registerPetClick();
      // Rapid-poke easter egg: 3+ clicks within 1s occasionally triggers soft peek/surprised
      const now = Date.now();
      const recent = rapidPokeTimestampsRef.current.filter((t) => now - t <= 1000);
      recent.push(now);
      rapidPokeTimestampsRef.current = recent;
      if (recent.length >= 3) {
        rapidPokeTimestampsRef.current = [];
        playRapidPokeEasterEgg();
      }
      if (
        event.detail === 1 &&
        fileShelf.items.length > 0 &&
        !relay.isRelaying &&
        startup.composedOverride === null
      ) {
        fileShelf.toggleShelf();
        return;
      }
      if (!living.prefs.showHoverStats) {
        playful.triggerClickPreset(event.detail >= 2 ? "double" : "single");
      }
    },
    onDoubleClick: (event: ReactMouseEvent<HTMLElement>) => {
      baseInputHandlers.onDoubleClick(event);
      playful.triggerClickPreset("double");
    },
  };

  const livingPhysicsPaused =
    composed.dragging ||
    startup.composedOverride !== null ||
    relay.isRelaying ||
    fileShelf.phase === "drag_over" ||
    fileShelf.phase === "catch";

  const isTwiceCheerJump =
    !livingPhysicsPaused &&
    living.state === "music_twice" &&
    displayedComposed.bodySpriteRow === "idle" &&
    displayedComposed.emotionOverlay === null;

  const renderedComposed = isTwiceCheerJump
    ? { ...displayedComposed, bodySpriteRow: "jumping" as const }
    : displayedComposed;

  const twiceJump = getPetActionConfig(selectedPet?.slug).twiceJump;

  const livingFrameOverride: LivingFrameOverride = livingPhysicsPaused
    ? null
    : living.state === "typing"
      ? living.typingSide === "left"
        ? "leftTap"
        : "rightTap"
      : living.state === "sleepy"
        ? "sleep"
        : null;

  const showTypingDesk =
    !livingPhysicsPaused &&
    living.state === "typing" &&
    living.prefs.showTypingDesk;

  const showHoverStatsBubble =
    living.hoverStatsVisible &&
    !hideAllMessages &&
    !fileShelf.shelfOpen &&
    !composed.dragging;

  const activeSongTitle =
    living.prefs.musicSenseEnabled && living.smtc.status === "Playing"
      ? living.smtc.title
      : null;

  const showParcelBadge =
    selectedPet !== null &&
    fileShelf.items.length > 0 &&
    !selectedPet.customActions?.holding;

  return (
    <>
      <main
        className="pet-window"
        style={onStage ? { visibility: "hidden" } : undefined}
        onPointerDown={handlePointerDown}
        onContextMenu={handleContextMenu}
      >
        <div
          className="pet-window-stack"
          data-fit-pet={!hasOverlayAbovePet}
          data-fullscreen-hidden={fullscreenHidden ? "true" : undefined}
          data-fullscreen-peeking={fullscreenPeeking ? "true" : undefined}
          data-slider-resizing={sliderResizing ? "true" : undefined}
          ref={stackRef}
          style={
            selectedPet
              ? ({
                  "--pet-agent-message-min-width": `${Math.ceil(
                    selectedPet.frameWidth * petScale + 12,
                  )}px`,
                } as CSSProperties)
              : undefined
          }
        >
          {fileShelf.shelfOpen && !hideAllMessages ? (
            <PetFileShelfPopover
              batchCopiedCount={fileShelf.batchCopiedCount}
              copiedPath={fileShelf.copiedPath}
              isZh={isZhLocale}
              items={fileShelf.items}
              onClearAll={fileShelf.clearAll}
              onClose={fileShelf.closeShelf}
              onCopyFiles={(paths) => void fileShelf.copyFiles(paths)}
              onCopyPath={(path) => void fileShelf.copyPath(path)}
              onRemove={fileShelf.removeItem}
              onRevealInFolder={(path) => void fileShelf.revealInFolder(path)}
              onSelectItem={fileShelf.selectItem}
              onStartDragOut={(paths) => void fileShelf.startDragOut(paths)}
              onToggleSelectAll={fileShelf.toggleSelectAll}
              selectedPaths={fileShelf.selectedPaths}
            />
          ) : null}
          {!fileShelf.shelfOpen && !showHoverStatsBubble && displayedPlayfulBubble ? (
            <div
              className="pet-agent-messages pet-playful-bubble"
              onClick={playful.clearBubble}
            >
              <div className="pet-agent-message">
                <span className="pet-agent-text">{displayedPlayfulBubble}</span>
              </div>
            </div>
          ) : null}
          {selectedPet ? (
            <div className="pet-sprite-stage" style={exploring.look ? { rotate: exploring.look * 8 + "deg" } : undefined}>
              <PetHoverStatsBubble
                visible={showHoverStatsBubble}
                todayCount={living.todayClickCount}
                songTitle={activeSongTitle}
              />
              <PetLivingEffects
                state={livingPhysicsPaused ? "idle" : living.state}
                particles={living.particles}
                petSlug={selectedPet.slug}
                isZh={isZhLocale}
                copySeq={living.copySeq}
                pasteSeq={living.pasteSeq}
                jumpDurationMs={twiceJump.durationMs}
              />
              <div
                className="pet-living-body"
                data-living-state={livingPhysicsPaused ? "idle" : living.state}
                data-living-paused={livingPhysicsPaused ? "true" : "false"}
                data-typing-side={living.typingSide}
                data-typing-tier={living.typingSpeedTier}
                data-typing-beat={living.typingPulseSeq % 2}
                data-petting-beat={living.pettingSeq % 2}
                data-copy-beat={living.copySeq % 2}
                data-paste-beat={living.pasteSeq % 2}
                style={
                  {
                    "--twice-jump-peak": `${twiceJump.peakPx}px`,
                    "--twice-jump-sway": `${twiceJump.swayPx}px`,
                    "--twice-jump-tilt": `${twiceJump.tiltDeg}deg`,
                    "--twice-jump-duration": `${twiceJump.durationMs}ms`,
                  } as CSSProperties
                }
              >
                <PetSprite
                  pet={selectedPet}
                  composed={renderedComposed}
                  scale={petScale}
                  customAnimation={activeCustomAnimation}
                  catchState={fileShelf.phase}
                  livingFrameOverride={livingFrameOverride}
                  durationOverrideMs={isTwiceCheerJump ? twiceJump.durationMs : null}
                  inputHandlers={inputHandlers}
                />
              </div>
              <PetTypingDesk
                visible={showTypingDesk}
                side={living.typingSide}
                tier={living.typingSpeedTier}
                pulseSeq={living.typingPulseSeq}
              />
              {showParcelBadge ? (
                <button
                  aria-label={isZhLocale ? "打开文件暂存区" : "Open file shelf"}
                  className="pet-shelf-badge"
                  onClick={(event) => {
                    event.stopPropagation();
                    fileShelf.toggleShelf();
                  }}
                  onPointerDown={(event) => event.stopPropagation()}
                  title={
                    isZhLocale
                      ? `暂存了 ${fileShelf.items.length} 个文件（点击展开）`
                      : `${fileShelf.items.length} stashed file(s) (click to open)`
                  }
                  type="button"
                >
                  <Package aria-hidden="true" />
                  <span>{fileShelf.items.length}</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </main>
      <Toaster position="bottom-center" />
    </>
  );
}
