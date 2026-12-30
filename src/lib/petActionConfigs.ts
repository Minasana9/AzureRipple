export type BuiltInLovelySlug =
  | "navely"
  | "jeongvely"
  | "movely"
  | "savely"
  | "jively"
  | "mively"
  | "davely"
  | "chaevely"
  | "tzuvely";

export type ActionOverlayOffset = {
  offsetX: number;
  offsetY: number;
};

export type TwiceJumpStyle = {
  /** Peak vertical jump height in px (positive magnitude, applied upward) */
  peakPx: number;
  /** Horizontal sway amplitude in px */
  swayPx: number;
  /** Tilt angle in deg */
  tiltDeg: number;
  /** Full jump cycle duration in ms */
  durationMs: number;
};

export type VoicePitchRange = {
  min: number;
  max: number;
};

export type PetActionConfig = {
  /** Primary TWICE member support color (hex) */
  accentColor: string;
  /** Soft translucent tint used for badge/bubble background & glow */
  accentSoft: string;
  /** High-contrast text/icon color derived from the member palette */
  accentText: string;
  /** Bubble copy for Ctrl+C */
  copyText: string;
  /** Bubble copy for Ctrl+V */
  pasteText: string;
  /** Compact badge copy for System Mute (zh / en) */
  muteTextZh: string;
  muteTextEn: string;
  /**
   * Scale multiplier applied when playing Row 5 (`jumping`) to compensate for
   * spritesheets where the jumping frames were drawn smaller to fit headroom.
   */
  jumpingScale: number;
  /** Per-pet high-jump motion profile when a TWICE song triggers `music_twice` */
  twiceJump: TwiceJumpStyle;
  /** Per-member character voice playbackRate range (UI sounds stay at 1.0) */
  voicePitch: VoicePitchRange;
  /** Per-action overlay position fine-tuning (px) */
  offsets: {
    copy: ActionOverlayOffset;
    paste: ActionOverlayOffset;
    mute: ActionOverlayOffset;
  };
};

const DEFAULT_OFFSETS = {
  copy: { offsetX: 0, offsetY: -14 },
  paste: { offsetX: 18, offsetY: 22 },
  mute: { offsetX: 10, offsetY: -12 },
} as const;

export const DEFAULT_PET_ACTION_CONFIG: PetActionConfig = {
  accentColor: "#60C6F0",
  accentSoft: "rgba(96, 198, 240, 0.16)",
  accentText: "#1C76A8",
  copyText: "GET!",
  pasteText: "PASTE!",
  muteTextZh: "静音中",
  muteTextEn: "Muted",
  jumpingScale: 1,
  twiceJump: { peakPx: 9, swayPx: 5, tiltDeg: 3.5, durationMs: 700 },
  voicePitch: { min: 0.99, max: 1.03 },
  offsets: {
    copy: { ...DEFAULT_OFFSETS.copy },
    paste: { ...DEFAULT_OFFSETS.paste },
    mute: { ...DEFAULT_OFFSETS.mute },
  },
};

/**
 * Per-pet configuration for TwicePal's 9 built-in Lovely companions.
 * Adjust `accentColor`, `offsets` (`offsetX` / `offsetY`), or bubble copy here
 * anytime to fine-tune each pet individually.
 */
export const PET_ACTION_CONFIGS: Record<BuiltInLovelySlug, PetActionConfig> = {
  navely: {
    accentColor: "#5AC4F0",
    accentSoft: "rgba(90, 196, 240, 0.16)",
    accentText: "#17729E",
    copyText: "GET!",
    pasteText: "PASTE!",
    muteTextZh: "静音中",
    muteTextEn: "Muted",
    jumpingScale: 1.22,
    twiceJump: { peakPx: 9, swayPx: 5, tiltDeg: 3.5, durationMs: 700 },
    voicePitch: { min: 1.05, max: 1.08 },
    offsets: {
      copy: { offsetX: 0, offsetY: -14 },
      paste: { offsetX: 18, offsetY: 22 },
      mute: { offsetX: 8, offsetY: -12 },
    },
  },
  jeongvely: {
    accentColor: "#95CC52",
    accentSoft: "rgba(149, 204, 82, 0.16)",
    accentText: "#4B7A18",
    copyText: "GET!",
    pasteText: "PASTE!",
    muteTextZh: "静音中",
    muteTextEn: "Muted",
    jumpingScale: 1.42,
    twiceJump: { peakPx: 8, swayPx: 6, tiltDeg: 4, durationMs: 740 },
    voicePitch: { min: 0.93, max: 0.97 },
    offsets: {
      copy: { offsetX: 0, offsetY: -14 },
      paste: { offsetX: 18, offsetY: 22 },
      mute: { offsetX: 8, offsetY: -12 },
    },
  },
  movely: {
    accentColor: "#F687A8",
    accentSoft: "rgba(246, 135, 168, 0.16)",
    accentText: "#B9325E",
    copyText: "GET!",
    pasteText: "PASTE!",
    muteTextZh: "静音中",
    muteTextEn: "Muted",
    jumpingScale: 1,
    twiceJump: { peakPx: 11, swayPx: 5, tiltDeg: 4, durationMs: 660 },
    voicePitch: { min: 0.99, max: 1.03 },
    offsets: {
      copy: { offsetX: 0, offsetY: -14 },
      paste: { offsetX: 18, offsetY: 22 },
      mute: { offsetX: 8, offsetY: -12 },
    },
  },
  savely: {
    accentColor: "#A680E8",
    accentSoft: "rgba(166, 128, 232, 0.16)",
    accentText: "#623AA8",
    copyText: "GET!",
    pasteText: "PASTE!",
    muteTextZh: "静音中",
    muteTextEn: "Muted",
    jumpingScale: 1.52,
    twiceJump: { peakPx: 10, swayPx: 4, tiltDeg: 3, durationMs: 680 },
    voicePitch: { min: 1.05, max: 1.08 },
    offsets: {
      copy: { offsetX: 0, offsetY: -14 },
      paste: { offsetX: 18, offsetY: 22 },
      mute: { offsetX: 8, offsetY: -12 },
    },
  },
  jively: {
    accentColor: "#F5A642",
    accentSoft: "rgba(245, 166, 66, 0.16)",
    accentText: "#A85E0C",
    copyText: "GET!",
    pasteText: "PASTE!",
    muteTextZh: "静音中",
    muteTextEn: "Muted",
    jumpingScale: 1.3,
    twiceJump: { peakPx: 12, swayPx: 5, tiltDeg: 3.5, durationMs: 690 },
    voicePitch: { min: 0.99, max: 1.03 },
    offsets: {
      copy: { offsetX: 0, offsetY: -14 },
      paste: { offsetX: 18, offsetY: 22 },
      mute: { offsetX: 8, offsetY: -12 },
    },
  },
  mively: {
    accentColor: "#53C6B4",
    accentSoft: "rgba(83, 198, 180, 0.16)",
    accentText: "#157B6B",
    copyText: "GET!",
    pasteText: "PASTE!",
    muteTextZh: "静音中",
    muteTextEn: "Muted",
    jumpingScale: 0.92,
    twiceJump: { peakPx: 8, swayPx: 3, tiltDeg: 2.5, durationMs: 760 },
    voicePitch: { min: 0.93, max: 0.97 },
    offsets: {
      copy: { offsetX: 0, offsetY: -14 },
      paste: { offsetX: 18, offsetY: 22 },
      mute: { offsetX: 8, offsetY: -12 },
    },
  },
  davely: {
    accentColor: "#8FA8C4",
    accentSoft: "rgba(143, 168, 196, 0.18)",
    accentText: "#475E79",
    copyText: "GET!",
    pasteText: "PASTE!",
    muteTextZh: "静音中",
    muteTextEn: "Muted",
    jumpingScale: 1.08,
    twiceJump: { peakPx: 10, swayPx: 6, tiltDeg: 4.5, durationMs: 680 },
    voicePitch: { min: 1.05, max: 1.08 },
    offsets: {
      copy: { offsetX: 0, offsetY: -14 },
      paste: { offsetX: 18, offsetY: 22 },
      mute: { offsetX: 8, offsetY: -12 },
    },
  },
  chaevely: {
    accentColor: "#EE556B",
    accentSoft: "rgba(238, 85, 107, 0.16)",
    accentText: "#B3243A",
    copyText: "GET!",
    pasteText: "PASTE!",
    muteTextZh: "静音中",
    muteTextEn: "Muted",
    jumpingScale: 1.2,
    twiceJump: { peakPx: 11, swayPx: 5, tiltDeg: 4, durationMs: 670 },
    voicePitch: { min: 0.99, max: 1.03 },
    offsets: {
      copy: { offsetX: 0, offsetY: -14 },
      paste: { offsetX: 18, offsetY: 22 },
      mute: { offsetX: 8, offsetY: -12 },
    },
  },
  tzuvely: {
    accentColor: "#3F7BE5",
    accentSoft: "rgba(63, 123, 229, 0.16)",
    accentText: "#1F50AA",
    copyText: "GET!",
    pasteText: "PASTE!",
    muteTextZh: "静音中",
    muteTextEn: "Muted",
    jumpingScale: 1.25,
    twiceJump: { peakPx: 9, swayPx: 3, tiltDeg: 2.5, durationMs: 750 },
    voicePitch: { min: 0.93, max: 0.97 },
    offsets: {
      copy: { offsetX: 0, offsetY: -14 },
      paste: { offsetX: 18, offsetY: 22 },
      mute: { offsetX: 8, offsetY: -12 },
    },
  },
};

export function getPetActionConfig(petSlugOrId?: string | null): PetActionConfig {
  if (!petSlugOrId) return DEFAULT_PET_ACTION_CONFIG;
  const normalized = petSlugOrId
    .replace(/^(system|user):/i, "")
    .trim()
    .toLowerCase();
  if (normalized in PET_ACTION_CONFIGS) {
    return PET_ACTION_CONFIGS[normalized as BuiltInLovelySlug];
  }
  return DEFAULT_PET_ACTION_CONFIG;
}
