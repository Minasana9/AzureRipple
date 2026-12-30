import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  LIVING_PET_CLICK_COUNT_CHANGED_EVENT,
  LIVING_PET_CLICK_STATS_STORAGE_KEY,
  LIVING_PET_COUNT_RESET_EVENT,
  LIVING_PET_PREFS_CHANGED_EVENT,
  LIVING_PET_PREFS_STORAGE_KEY,
  incrementTodayClickCount,
  loadLivingPetPrefs,
  loadTodayClickCount,
  normalizeLivingPetPrefs,
} from "../lib/livingPetPrefs";
import type { LivingPetPrefs } from "../lib/livingPetPrefs";

export type LivingPetState =
  | "copy"
  | "paste"
  | "petting"
  | "typing"
  | "mute"
  | "music_twice"
  | "music_normal"
  | "sleepy"
  | "idle";

export type ClipboardShortcutAction = "copy" | "paste";

export type TypingHandSide = "left" | "right";
export type TypingSpeedTier = "slow" | "medium" | "fast";

export type TypingPulsePayload = {
  side: TypingHandSide;
  speed: number;
  todayCount: number;
};

export type TypingStatsSnapshot = {
  date: string;
  todayCount: number;
  sleepy: boolean;
};

export type SmtcPlaybackStatus = "Playing" | "Paused" | "Stopped";

export type SmtcMediaState = {
  title: string;
  artist: string;
  album: string;
  status: SmtcPlaybackStatus;
  isTwice: boolean;
};

export type LivingParticleKind = "heart" | "sparkle" | "note";

export type LivingParticle = {
  id: number;
  kind: LivingParticleKind;
  offsetX: number;
  delayMs: number;
};

const TYPING_DECAY_MS = 450;
const PETTING_DURATION_MS = 650;
const CLIPBOARD_ACTION_DURATION_MS = 1200;
const HOVER_STATS_DELAY_MS = 60;
const PARTICLE_LIFETIME_MS = 960;
const FAST_TYPING_PARTICLE_COOLDOWN_MS = 280;
const STROKE_WINDOW_MS = 550;
const STROKE_DISTANCE_THRESHOLD_PX = 86;
const STROKE_REVERSALS_THRESHOLD = 2;
const STROKE_COOLDOWN_MS = 1100;

const EMPTY_SMTC: SmtcMediaState = {
  title: "",
  artist: "",
  album: "",
  status: "Stopped",
  isTwice: false,
};

function hasTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function speedTierFromCps(cps: number): TypingSpeedTier {
  if (cps >= 6) return "fast";
  if (cps >= 3) return "medium";
  return "slow";
}

export function deriveLivingPetState(params: {
  clipboardAction: ClipboardShortcutAction | null;
  isPetting: boolean;
  isTyping: boolean;
  isMuted: boolean;
  smtc: SmtcMediaState;
  isSleepy: boolean;
  prefs: LivingPetPrefs;
}): LivingPetState {
  if (params.clipboardAction === "copy") return "copy";
  if (params.clipboardAction === "paste") return "paste";
  if (params.isPetting) return "petting";
  if (params.prefs.typingEnabled && params.isTyping) return "typing";
  if (params.isMuted) return "mute";
  if (params.prefs.musicSenseEnabled && params.smtc.status === "Playing") {
    return params.smtc.isTwice ? "music_twice" : "music_normal";
  }
  if (params.prefs.sleepyModeEnabled && params.isSleepy) return "sleepy";
  return "idle";
}

export type UseLivingPetSenseResult = {
  state: LivingPetState;
  prefs: LivingPetPrefs;
  todayCount: number;
  todayClickCount: number;
  typingSide: TypingHandSide;
  typingSpeed: number;
  typingSpeedTier: TypingSpeedTier;
  typingPulseSeq: number;
  pettingSeq: number;
  copySeq: number;
  pasteSeq: number;
  isMuted: boolean;
  smtc: SmtcMediaState;
  isSleepy: boolean;
  particles: LivingParticle[];
  hoverStatsVisible: boolean;
  triggerPetting: () => void;
  registerPetClick: () => void;
  handlePetPointerEnter: () => void;
  handlePetPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  handlePetPointerLeave: () => void;
};

export function useLivingPetSense(opts?: {
  dragging?: boolean;
}): UseLivingPetSenseResult {
  const dragging = Boolean(opts?.dragging);
  const [prefs, setPrefs] = useState<LivingPetPrefs>(() => loadLivingPetPrefs());
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const [todayCount, setTodayCount] = useState(0);
  const [todayClickCount, setTodayClickCount] = useState(() => loadTodayClickCount());
  const [isSleepy, setIsSleepy] = useState(false);
  const [smtc, setSmtc] = useState<SmtcMediaState>(EMPTY_SMTC);

  const [isTyping, setIsTyping] = useState(false);
  const [typingSide, setTypingSide] = useState<TypingHandSide>("left");
  const [typingSpeed, setTypingSpeed] = useState(0);
  const [typingPulseSeq, setTypingPulseSeq] = useState(0);

  const [isPetting, setIsPetting] = useState(false);
  const [pettingSeq, setPettingSeq] = useState(0);
  const [clipboardAction, setClipboardAction] =
    useState<ClipboardShortcutAction | null>(null);
  const [copySeq, setCopySeq] = useState(0);
  const [pasteSeq, setPasteSeq] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [particles, setParticles] = useState<LivingParticle[]>([]);
  const [hoverStatsVisible, setHoverStatsVisible] = useState(false);

  const typingDecayTimerRef = useRef<number | null>(null);
  const pettingTimerRef = useRef<number | null>(null);
  const clipboardTimerRef = useRef<number | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const particleTimersRef = useRef<number[]>([]);
  const particleIdRef = useRef(1);
  const lastFastParticleAtRef = useRef(0);
  const strokeRef = useRef<{
    lastX: number | null;
    lastDir: number;
    distance: number;
    reversals: number;
    startedAt: number;
    cooldownUntil: number;
  }>({
    lastX: null,
    lastDir: 0,
    distance: 0,
    reversals: 0,
    startedAt: 0,
    cooldownUntil: 0,
  });

  const spawnParticles = useCallback(
    (specs: Array<{ kind: LivingParticleKind; offsetX: number; delayMs: number }>) => {
      const created: LivingParticle[] = specs.map((spec) => ({
        id: particleIdRef.current++,
        kind: spec.kind,
        offsetX: spec.offsetX,
        delayMs: spec.delayMs,
      }));
      const ids = new Set(created.map((item) => item.id));
      setParticles((current) => [...current.slice(-6), ...created]);
      const timerId = window.setTimeout(() => {
        setParticles((current) => current.filter((item) => !ids.has(item.id)));
        particleTimersRef.current = particleTimersRef.current.filter(
          (id) => id !== timerId,
        );
      }, PARTICLE_LIFETIME_MS);
      particleTimersRef.current.push(timerId);
    },
    [],
  );

  const triggerPetting = useCallback(() => {
    setIsPetting(true);
    setPettingSeq((seq) => seq + 1);
    if (prefsRef.current.showHoverStats && !dragging) {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      setHoverStatsVisible(true);
    }
    if (pettingTimerRef.current !== null) {
      window.clearTimeout(pettingTimerRef.current);
    }
    pettingTimerRef.current = window.setTimeout(() => {
      pettingTimerRef.current = null;
      setIsPetting(false);
    }, PETTING_DURATION_MS);

    spawnParticles([
      { kind: "heart", offsetX: -16, delayMs: 0 },
      { kind: "sparkle", offsetX: 18, delayMs: 70 },
      { kind: "heart", offsetX: 2, delayMs: 140 },
    ]);
  }, [dragging, spawnParticles]);

  const registerPetClick = useCallback(() => {
    const next = incrementTodayClickCount();
    setTodayClickCount(next);
    triggerPetting();
  }, [triggerPetting]);

  const handlePetPointerEnter = useCallback(() => {
    if (!prefsRef.current.showHoverStats || dragging) {
      return;
    }
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
    }
    hoverTimerRef.current = window.setTimeout(() => {
      hoverTimerRef.current = null;
      setHoverStatsVisible(true);
    }, HOVER_STATS_DELAY_MS);
  }, [dragging]);

  const handlePetPointerLeave = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setHoverStatsVisible(false);
    strokeRef.current.lastX = null;
    strokeRef.current.lastDir = 0;
    strokeRef.current.distance = 0;
    strokeRef.current.reversals = 0;
  }, []);

  const handlePetPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (dragging) return;
      const now = Date.now();
      const stroke = strokeRef.current;
      if (now < stroke.cooldownUntil) {
        stroke.lastX = event.clientX;
        return;
      }
      if (stroke.lastX === null || now - stroke.startedAt > STROKE_WINDOW_MS) {
        stroke.lastX = event.clientX;
        stroke.lastDir = 0;
        stroke.distance = 0;
        stroke.reversals = 0;
        stroke.startedAt = now;
        return;
      }
      const dx = event.clientX - stroke.lastX;
      stroke.lastX = event.clientX;
      if (Math.abs(dx) < 3) return;
      const dir = dx > 0 ? 1 : -1;
      stroke.distance += Math.abs(dx);
      if (stroke.lastDir !== 0 && dir !== stroke.lastDir) {
        stroke.reversals += 1;
      }
      stroke.lastDir = dir;
      if (
        stroke.distance >= STROKE_DISTANCE_THRESHOLD_PX &&
        stroke.reversals >= STROKE_REVERSALS_THRESHOLD
      ) {
        stroke.cooldownUntil = now + STROKE_COOLDOWN_MS;
        stroke.distance = 0;
        stroke.reversals = 0;
        triggerPetting();
      }
    },
    [dragging, triggerPetting],
  );

  // Hide hover bubble immediately when dragging starts or showHoverStats is toggled off
  useEffect(() => {
    if (dragging || !prefs.showHoverStats) {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      setHoverStatsVisible(false);
    }
  }, [dragging, prefs.showHoverStats]);

  // Initial snapshot + Tauri event subscriptions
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
          if (disposed || !snapshot) return;
          setTodayCount(snapshot.todayCount ?? 0);
          setIsSleepy(Boolean(snapshot.sleepy));
        })
        .catch(() => {
          // Non-fatal in test/preview environments
        });

      void invoke<SmtcMediaState>("smtc_get_current")
        .then((media) => {
          if (disposed || !media) return;
          setSmtc(media);
        })
        .catch(() => {
          // Non-fatal
        });

      void invoke<boolean>("get_system_mute")
        .then((muted) => {
          if (disposed) return;
          setIsMuted(Boolean(muted));
        })
        .catch(() => {
          // Non-fatal
        });

      const register = async () => {
        const cleanups = await Promise.all([
          listen<TypingPulsePayload>("typing-pulse", (event) => {
            if (disposed) return;
            const payload = event.payload;
            setTodayCount(payload.todayCount);
            setIsSleepy(false);
            if (!prefsRef.current.typingEnabled) {
              return;
            }
            setTypingSide(payload.side === "right" ? "right" : "left");
            setTypingSpeed(payload.speed);
            setIsTyping(true);
            setTypingPulseSeq((seq) => seq + 1);

            if (typingDecayTimerRef.current !== null) {
              window.clearTimeout(typingDecayTimerRef.current);
            }
            typingDecayTimerRef.current = window.setTimeout(() => {
              typingDecayTimerRef.current = null;
              setIsTyping(false);
              setTypingSpeed(0);
            }, TYPING_DECAY_MS);

            if (payload.speed >= 6) {
              const now = Date.now();
              if (now - lastFastParticleAtRef.current >= FAST_TYPING_PARTICLE_COOLDOWN_MS) {
                lastFastParticleAtRef.current = now;
                const kind: LivingParticleKind =
                  payload.todayCount % 2 === 0 ? "note" : "sparkle";
                const offsetX = payload.side === "left" ? -18 : 18;
                spawnParticles([{ kind, offsetX, delayMs: 0 }]);
              }
            }
          }),
          listen<boolean>("idle-sleep-change", (event) => {
            if (disposed) return;
            setIsSleepy(Boolean(event.payload));
          }),
          listen<SmtcMediaState>("smtc-update", (event) => {
            if (disposed) return;
            setSmtc(event.payload ?? EMPTY_SMTC);
          }),
          listen<boolean>("system-mute-change", (event) => {
            if (disposed) return;
            setIsMuted(Boolean(event.payload));
          }),
          listen<ClipboardShortcutAction>("clipboard-shortcut", (event) => {
            if (disposed) return;
            const action = event.payload;
            if (action !== "copy" && action !== "paste") return;
            setIsSleepy(false);
            setClipboardAction(action);
            if (action === "copy") {
              setCopySeq((seq) => seq + 1);
            } else {
              setPasteSeq((seq) => seq + 1);
            }
            if (clipboardTimerRef.current !== null) {
              window.clearTimeout(clipboardTimerRef.current);
            }
            clipboardTimerRef.current = window.setTimeout(() => {
              clipboardTimerRef.current = null;
              setClipboardAction(null);
            }, CLIPBOARD_ACTION_DURATION_MS);
          }),
          listen<Partial<LivingPetPrefs>>(
            LIVING_PET_PREFS_CHANGED_EVENT,
            (event) => {
              if (disposed) return;
              setPrefs(normalizeLivingPetPrefs(event.payload));
            },
          ),
          listen<number>(LIVING_PET_COUNT_RESET_EVENT, (event) => {
            if (disposed) return;
            setTodayCount(typeof event.payload === "number" ? event.payload : 0);
          }),
          listen<number>(LIVING_PET_CLICK_COUNT_CHANGED_EVENT, (event) => {
            if (disposed) return;
            setTodayClickCount(typeof event.payload === "number" ? event.payload : 0);
          }),
          listen("pet-cursor-outside", () => {
            if (disposed) return;
            if (hoverTimerRef.current !== null) {
              window.clearTimeout(hoverTimerRef.current);
              hoverTimerRef.current = null;
            }
            setHoverStatsVisible(false);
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
      if (typingDecayTimerRef.current !== null) {
        window.clearTimeout(typingDecayTimerRef.current);
      }
      if (pettingTimerRef.current !== null) {
        window.clearTimeout(pettingTimerRef.current);
      }
      if (clipboardTimerRef.current !== null) {
        window.clearTimeout(clipboardTimerRef.current);
      }
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
      particleTimersRef.current.forEach((id) => window.clearTimeout(id));
      particleTimersRef.current = [];
    };
  }, [spawnParticles]);

  const typingSpeedTier = useMemo(
    () => speedTierFromCps(typingSpeed),
    [typingSpeed],
  );

  const state = useMemo(
    () =>
      deriveLivingPetState({
        clipboardAction,
        isPetting,
        isTyping,
        isMuted,
        smtc,
        isSleepy,
        prefs,
      }),
    [clipboardAction, isPetting, isTyping, isMuted, smtc, isSleepy, prefs],
  );

  return {
    state,
    prefs,
    todayCount,
    todayClickCount,
    typingSide,
    typingSpeed,
    typingSpeedTier,
    typingPulseSeq,
    pettingSeq,
    copySeq,
    pasteSeq,
    isMuted,
    smtc,
    isSleepy,
    particles,
    hoverStatsVisible,
    triggerPetting,
    registerPetClick,
    handlePetPointerEnter,
    handlePetPointerMove,
    handlePetPointerLeave,
  };
}
