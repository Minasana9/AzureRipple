import type { PetSounds } from "./appTypes";

export type PetCustomSoundSlotKey =
  | "spawn"
  | "click"
  | "typing"
  | "petting"
  | "rapidPoke"
  | "musicTwice"
  | "sleep"
  | "fullscreenHide"
  | "dragLand"
  | "copy"
  | "paste"
  | "muteToggle"
  | "fileShelf"
  | "idle";

export type PetCustomSoundSlotSpec = {
  key: PetCustomSoundSlotKey;
  labelZh: string;
  labelEn: string;
  /** Whether a built-in default audio exists when unconfigured */
  hasBuiltInDefault: boolean;
  /** Default volume percentage when playing built-in fallback */
  defaultVolumePct: number;
};

export const PET_CUSTOM_SOUND_SLOTS: readonly PetCustomSoundSlotSpec[] = [
  {
    key: "spawn",
    labelZh: "召唤 / 出场 (Spawn)",
    labelEn: "Spawn / Greeting",
    hasBuiltInDefault: true,
    defaultVolumePct: 62,
  },
  {
    key: "click",
    labelZh: "单击互动 (Click)",
    labelEn: "Single Click",
    hasBuiltInDefault: true,
    defaultVolumePct: 26,
  },
  {
    key: "typing",
    labelZh: "敲击打字 (Bongo Mode)",
    labelEn: "Typing (Bongo Mode)",
    hasBuiltInDefault: false,
    defaultVolumePct: 35,
  },
  {
    key: "petting",
    labelZh: "抚摸 / 摸摸头 (Petting)",
    labelEn: "Petting / Head Pat",
    hasBuiltInDefault: true,
    defaultVolumePct: 62,
  },
  {
    key: "rapidPoke",
    labelZh: "连戳 / 双击彩蛋 (Poke)",
    labelEn: "Rapid Poke / Double Click",
    hasBuiltInDefault: true,
    defaultVolumePct: 60,
  },
  {
    key: "musicTwice",
    labelZh: "TWICE 听歌应援 (Cheer)",
    labelEn: "TWICE Music Cheer",
    hasBuiltInDefault: true,
    defaultVolumePct: 62,
  },
  {
    key: "sleep",
    labelZh: "深夜犯困 / 打盹 (Sleep)",
    labelEn: "Late-Night Sleepy",
    hasBuiltInDefault: true,
    defaultVolumePct: 60,
  },
  {
    key: "fullscreenHide",
    labelZh: "全屏避让 / 边缘露脸 (Peek)",
    labelEn: "Fullscreen Peek / Hide",
    hasBuiltInDefault: true,
    defaultVolumePct: 60,
  },
  {
    key: "dragLand",
    labelZh: "拖拽松手落地 (Land)",
    labelEn: "Drag & Land",
    hasBuiltInDefault: true,
    defaultVolumePct: 60,
  },
  {
    key: "copy",
    labelZh: "Ctrl+C 复制联动 (Copy)",
    labelEn: "Ctrl+C Copy",
    hasBuiltInDefault: true,
    defaultVolumePct: 26,
  },
  {
    key: "paste",
    labelZh: "Ctrl+V 粘贴联动 (Paste)",
    labelEn: "Ctrl+V Paste",
    hasBuiltInDefault: true,
    defaultVolumePct: 26,
  },
  {
    key: "muteToggle",
    labelZh: "系统静音切换 (Mute)",
    labelEn: "System Mute Toggle",
    hasBuiltInDefault: true,
    defaultVolumePct: 24,
  },
  {
    key: "fileShelf",
    labelZh: "文件暂存接住 (File Shelf)",
    labelEn: "File Shelf Catch",
    hasBuiltInDefault: true,
    defaultVolumePct: 26,
  },
  {
    key: "idle",
    labelZh: "挂机 / 闲置 (Idle)",
    labelEn: "Idle / Ambient",
    hasBuiltInDefault: false,
    defaultVolumePct: 50,
  },
];

export function resolveBuiltInSoundPath(
  slot: PetCustomSoundSlotKey,
  sounds?: PetSounds,
): string | undefined {
  switch (slot) {
    case "spawn":
    case "musicTwice":
      return sounds?.agentSounds?.celebrating;
    case "click":
      return sounds?.uiSounds?.tap ?? sounds?.interactionSounds?.click;
    case "petting":
      return sounds?.interactionSounds?.petted;
    case "rapidPoke":
      return sounds?.interactionSounds?.doubleClick ?? sounds?.agentSounds?.inspecting;
    case "sleep":
      return sounds?.agentSounds?.thinking;
    case "fullscreenHide":
      return sounds?.agentSounds?.inspecting;
    case "dragLand":
      return sounds?.interactionSounds?.dragLand;
    case "copy":
      return (
        sounds?.uiSounds?.copy ??
        sounds?.uiSounds?.tap ??
        sounds?.interactionSounds?.click
      );
    case "paste":
      return (
        sounds?.uiSounds?.paste ??
        sounds?.uiSounds?.tap ??
        sounds?.interactionSounds?.click
      );
    case "muteToggle":
      return (
        sounds?.uiSounds?.muteToggle ??
        sounds?.uiSounds?.tap ??
        sounds?.interactionSounds?.click
      );
    case "fileShelf":
      return (
        sounds?.uiSounds?.fileShelf ??
        sounds?.uiSounds?.tap ??
        sounds?.interactionSounds?.click
      );
    case "typing":
    case "idle":
      return undefined;
  }
}
