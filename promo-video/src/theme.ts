export const FONT_SANS =
  '"HarmonyOS Sans SC", "MiSans", "PingFang SC", "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif';
export const FONT_MONO =
  '"JetBrains Mono", "Cascadia Code", "Consolas", monospace';

export const COLORS = {
  // TWICE Brand Signature (Icon)
  apricot: "#FFAF7B",
  neonMagenta: "#EC528B",
  coral: "#F77A84",
  // TwicePal App UI Macaron Theme
  skyBlue: "#6CC4EE",
  skySoft: "#E6F5FD",
  sakuraPink: "#F9A8C9",
  sakuraSoft: "#FFF0F6",
  // Surfaces & Ink
  bgLight: "#F5FAFE",
  bgDark: "#0F172A",
  ink: "#152238",
  inkMuted: "#516582",
  white: "#FFFFFF",
  glassBg: "rgba(255, 255, 255, 0.78)",
  glassBorder: "rgba(255, 255, 255, 0.92)",
} as const;

export const SPRING_SMOOTH = {
  damping: 22,
  stiffness: 160,
  mass: 0.9,
} as const;

export const SPRING_BOUNCY = {
  damping: 14,
  stiffness: 200,
  mass: 0.8,
} as const;

export const SPRING_SNAPPY = {
  damping: 26,
  stiffness: 260,
  mass: 0.7,
} as const;

export type PetActionId =
  | "idle"
  | "running-right"
  | "running-left"
  | "waving"
  | "jumping"
  | "failed"
  | "waiting"
  | "running"
  | "review";

export const PET_ACTIONS: Record<
  PetActionId,
  { row: number; frames: number; durationMs: number; labelZh: string }
> = {
  idle: { row: 0, frames: 6, durationMs: 1100, labelZh: "待机" },
  "running-right": { row: 1, frames: 8, durationMs: 1060, labelZh: "向右跑" },
  "running-left": { row: 2, frames: 8, durationMs: 1060, labelZh: "向左跑" },
  waving: { row: 3, frames: 4, durationMs: 700, labelZh: "挥手打招呼" },
  jumping: { row: 4, frames: 5, durationMs: 840, labelZh: "开心跳跃" },
  failed: { row: 5, frames: 8, durationMs: 1220, labelZh: "委屈哭哭" },
  waiting: { row: 6, frames: 6, durationMs: 1010, labelZh: "歪头等待" },
  running: { row: 7, frames: 6, durationMs: 820, labelZh: "忙碌干活" },
  review: { row: 8, frames: 6, durationMs: 1030, labelZh: "抱牌查看" },
};

export interface BuiltInPetMeta {
  id: string;
  name: string;
  memberZh: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  gridRows: number;
  jumpingScale: number;
  defaultAction: PetActionId;
}

export const BUILT_IN_PETS: readonly BuiltInPetMeta[] = [
  {
    id: "navely",
    name: "NAVELY",
    memberZh: "娜琏 · Nayeon",
    accent: "#5AC4F0",
    accentSoft: "rgba(90, 196, 240, 0.18)",
    accentText: "#17729E",
    gridRows: 11,
    jumpingScale: 1.22,
    defaultAction: "waving",
  },
  {
    id: "jeongvely",
    name: "JEONGVELY",
    memberZh: "定延 · Jeongyeon",
    accent: "#95CC52",
    accentSoft: "rgba(149, 204, 82, 0.18)",
    accentText: "#4B7A18",
    gridRows: 11,
    jumpingScale: 1.42,
    defaultAction: "jumping",
  },
  {
    id: "movely",
    name: "MOVELY",
    memberZh: "平井桃 · Momo",
    accent: "#F687A8",
    accentSoft: "rgba(246, 135, 168, 0.18)",
    accentText: "#B9325E",
    gridRows: 11,
    jumpingScale: 1.0,
    defaultAction: "running",
  },
  {
    id: "savely",
    name: "SAVELY",
    memberZh: "凑崎纱夏 · Sana",
    accent: "#A680E8",
    accentSoft: "rgba(166, 128, 232, 0.18)",
    accentText: "#623AA8",
    gridRows: 11,
    jumpingScale: 1.52,
    defaultAction: "waving",
  },
  {
    id: "jively",
    name: "JIVELY",
    memberZh: "志效 · Jihyo",
    accent: "#F5A642",
    accentSoft: "rgba(245, 166, 66, 0.18)",
    accentText: "#A85E0C",
    gridRows: 11,
    jumpingScale: 1.3,
    defaultAction: "jumping",
  },
  {
    id: "mively",
    name: "MIVELY",
    memberZh: "名井南 · Mina",
    accent: "#53C6B4",
    accentSoft: "rgba(83, 198, 180, 0.18)",
    accentText: "#157B6B",
    gridRows: 9,
    jumpingScale: 0.92,
    defaultAction: "review",
  },
  {
    id: "davely",
    name: "DAVELY",
    memberZh: "多贤 · Dahyun",
    accent: "#8FA8C4",
    accentSoft: "rgba(143, 168, 196, 0.2)",
    accentText: "#475E79",
    gridRows: 9,
    jumpingScale: 1.08,
    defaultAction: "waiting",
  },
  {
    id: "chaevely",
    name: "CHAEVELY",
    memberZh: "彩瑛 · Chaeyoung",
    accent: "#EE556B",
    accentSoft: "rgba(238, 85, 107, 0.18)",
    accentText: "#B3243A",
    gridRows: 9,
    jumpingScale: 1.2,
    defaultAction: "running-right",
  },
  {
    id: "tzuvely",
    name: "TZUVELY",
    memberZh: "子瑜 · Tzuyu",
    accent: "#3F7BE5",
    accentSoft: "rgba(63, 123, 229, 0.18)",
    accentText: "#1F50AA",
    gridRows: 9,
    jumpingScale: 1.25,
    defaultAction: "jumping",
  },
];
