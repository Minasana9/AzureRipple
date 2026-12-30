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
  gridRows: number;
  defaultAction: PetActionId;
}

export const BUILT_IN_PETS: readonly BuiltInPetMeta[] = [
  {
    id: "navely",
    name: "NAVELY",
    memberZh: "娜琏 · Nayeon",
    accent: "#5EC5F2",
    gridRows: 11,
    defaultAction: "waving",
  },
  {
    id: "jeongvely",
    name: "JEONGVELY",
    memberZh: "定延 · Jeongyeon",
    accent: "#A8D672",
    gridRows: 11,
    defaultAction: "jumping",
  },
  {
    id: "movely",
    name: "MOVELY",
    memberZh: "平井桃 · Momo",
    accent: "#F89BB8",
    gridRows: 11,
    defaultAction: "running",
  },
  {
    id: "savely",
    name: "SAVELY",
    memberZh: "凑崎纱夏 · Sana",
    accent: "#B48CF2",
    gridRows: 11,
    defaultAction: "waving",
  },
  {
    id: "jively",
    name: "JIVELY",
    memberZh: "志效 · Jihyo",
    accent: "#FFB677",
    gridRows: 11,
    defaultAction: "jumping",
  },
  {
    id: "mively",
    name: "MIVELY",
    memberZh: "名井南 · Mina",
    accent: "#6EDAC8",
    gridRows: 9,
    defaultAction: "review",
  },
  {
    id: "davely",
    name: "DAVELY",
    memberZh: "多贤 · Dahyun",
    accent: "#9AA9C2",
    gridRows: 9,
    defaultAction: "waiting",
  },
  {
    id: "chaevely",
    name: "CHAEVELY",
    memberZh: "彩瑛 · Chaeyoung",
    accent: "#F26B7A",
    gridRows: 9,
    defaultAction: "running-right",
  },
  {
    id: "tzuvely",
    name: "TZUVELY",
    memberZh: "子瑜 · Tzuyu",
    accent: "#528CE8",
    gridRows: 9,
    defaultAction: "jumping",
  },
];
