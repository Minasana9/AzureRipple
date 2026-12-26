import type { PetStateId } from "./appTypes";
import type { EmotionOverlayId } from "./petAnimation";

export interface PetActionPreviewItem {
  id: PetStateId;
  rowNumber: number;
  labelZh: string;
  labelEn: string;
}

/**
 * 全部 9 行 spritesheet.webp 动作列表（用于桌宠右键「切换动作 / 预览表情」子菜单）
 * 可按需修改 labelZh / labelEn 文案。
 */
export const PET_ACTION_PREVIEW_ITEMS: readonly PetActionPreviewItem[] = [
  { id: "idle", rowNumber: 1, labelZh: "1. 待机（第1行）", labelEn: "1. Idle (Row 1)" },
  { id: "running-right", rowNumber: 2, labelZh: "2. 向右跑（第2行）", labelEn: "2. Run Right (Row 2)" },
  { id: "running-left", rowNumber: 3, labelZh: "3. 向左跑（第3行）", labelEn: "3. Run Left (Row 3)" },
  { id: "waving", rowNumber: 4, labelZh: "4. 挥手打招呼（第4行）", labelEn: "4. Wave (Row 4)" },
  { id: "jumping", rowNumber: 5, labelZh: "5. 开心跳跃（第5行）", labelEn: "5. Jump (Row 5)" },
  { id: "failed", rowNumber: 6, labelZh: "6. 委屈哭哭（第6行）", labelEn: "6. Cry / Failed (Row 6)" },
  { id: "waiting", rowNumber: 7, labelZh: "7. 歪头等待（第7行）", labelEn: "7. Wait / Tilt (Row 7)" },
  { id: "running", rowNumber: 8, labelZh: "8. 忙碌干活（第8行）", labelEn: "8. Working (Row 8)" },
  { id: "review", rowNumber: 9, labelZh: "9. 抱牌查看（第9行）", labelEn: "9. Review (Row 9)" },
] as const;

/**
 * 正常待机时随机穿插播放的动作配置（覆盖第 1、3、4、5、7、8、9 行）
 */
export const RANDOM_IDLE_CONFIG = {
  /** 参与随机待机轮播的行（对应第 1、3、4、5、7、8、9 行） */
  rows: [
    "idle",
    "running-left",
    "waving",
    "jumping",
    "waiting",
    "running",
    "review",
  ] as readonly PetStateId[],
  /** 两次随机动作之间的间隔（毫秒） */
  intervalMinMs: 7_500,
  intervalMaxMs: 14_000,
  /** 每次随机动作持续播放时间（毫秒），结束后自动切回待机 */
  durationMinMs: 2_800,
  durationMaxMs: 4_200,
} as const;

export interface ClickInteractionPreset {
  /** 播放的 spritesheet 动作行 */
  spriteRow: PetStateId;
  /** 叠加的小表情图标（可为 null） */
  emotion: EmotionOverlayId | null;
  /** 桌宠上方显示的短气泡台词（可直接修改这里的文字） */
  bubble: string;
  /** 动作与气泡持续时长（毫秒） */
  durationMs: number;
}

/**
 * 单击 / 连续点击 / 双击桌宠时轮播的趣味互动动作与气泡台词配置。
 * 你可以随时修改、增删数组里的台词和动作！
 */
export const CLICK_INTERACTION_PRESETS: readonly ClickInteractionPreset[] = [
  {
    spriteRow: "waving",
    emotion: "sparkle",
    bubble: "嗨呀~ 今天也在认真工作吗？",
    durationMs: 2_200,
  },
  {
    spriteRow: "jumping",
    emotion: "heart",
    bubble: "好耶！贴贴~",
    durationMs: 2_000,
  },
  {
    spriteRow: "waiting",
    emotion: "question-mark",
    bubble: "嗯？找我有什么事呀？",
    durationMs: 2_400,
  },
  {
    spriteRow: "review",
    emotion: "loading-bubble",
    bubble: "抱牌围观中…让我看看！",
    durationMs: 2_600,
  },
  {
    spriteRow: "running",
    emotion: "sparkle",
    bubble: "冲鸭！元气满满干活啦~",
    durationMs: 2_400,
  },
  {
    spriteRow: "failed",
    emotion: "smoke",
    bubble: "呜呜…别戳啦好委屈！",
    durationMs: 2_400,
  },
  {
    spriteRow: "running-left",
    emotion: null,
    bubble: "左边溜达溜达~",
    durationMs: 2_000,
  },
  {
    spriteRow: "running-right",
    emotion: null,
    bubble: "右边巡逻一圈~",
    durationMs: 2_000,
  },
];

/** 右键手动预览某个动作时的持续时长（毫秒），之后自动恢复正常模式 */
export const MANUAL_PREVIEW_DURATION_MS = 6_000;
