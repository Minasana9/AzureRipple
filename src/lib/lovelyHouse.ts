import type { BuiltInLovelySlug } from "./petActionConfigs";

export type Member = BuiltInLovelySlug;
export type Pose = {
  x: number;
  y: number;
  motion: string;
  item?: number;
  row: number;
};

// Positions are foot anchors as percentages of the illustrated room.
const pose = (x: number, y: number, motion: string, item?: number, row = 0): Pose =>
  ({ x, y, motion, item, row });

export const routines: Record<Member, Pose[]> = {
  navely: [pose(24, 60, "mirror", 0), pose(24, 66, "hop", 11, 3), pose(23, 62, "dance", undefined, 4)],
  jeongvely: [pose(12, 57, "tidy", 11), pose(11, 65, "sweep", 1), pose(10, 59, "tuck", 11)],
  movely: [pose(27, 83, "dance", 13, 4), pose(22, 86, "snack", 2), pose(28, 87, "stepTurn", undefined, 3)],
  savely: [pose(39, 51, "sway", 3), pose(36, 61, "hug", 11, 3), pose(41, 52, "hop", 3)],
  jively: [pose(87, 58, "sing", 4, 3), pose(86, 58, "dance", 13, 4), pose(87, 59, "call", 4, 3)],
  mively: [pose(55, 51, "game", 5), pose(54, 62, "stepTurn", 15), pose(54, 53, "bow", undefined, 3)],
  davely: [pose(74, 54, "keys", 13), pose(72, 64, "peek", undefined, 3), pose(70, 59, "rap", 4)],
  chaevely: [pose(66, 88, "draw", 7), pose(71, 86, "write", 14), pose(64, 85, "rap", 12)],
  tzuvely: [pose(85, 84, "water", 8), pose(89, 87, "pet", 9), pose(83, 85, "aim", 10, 3)],
};

export const members = Object.keys(routines) as Member[];
export const stories = [
  { name: "2WICE", cast: { navely: pose(18, 72, "hop", 11, 4), jeongvely: pose(7, 58, "sweep", 1) },
    zh: "抱枕又乱啦！定延来收拾", en: "A little pillow trouble" },
  { name: "MiSaMo", cast: { movely: pose(34, 82, "dance", 13, 4), savely: pose(45, 82, "dance", undefined, 4), mively: pose(56, 82, "dance", 15, 4) },
    zh: "地毯上的三人舞", en: "Dance trio on the rug" },
  { name: "SaTzu", cast: { savely: pose(43, 79, "hug", 11, 3), tzuvely: pose(50, 79, "shy", undefined, 6) },
    zh: "偷袭成功！一个大大的拥抱", en: "A surprise hug" },
  { name: "豆彩", cast: { davely: pose(74, 54, "keys", 13), chaevely: pose(62, 79, "rap", 12) },
    zh: "钢琴和节拍的默契合奏", en: "Piano and beats" },
] as const;

export function availableStories(home: Member[]) {
  return stories.filter(story => Object.keys(story.cast).every(key => home.includes(key as Member)));
}

export const activities = {
  feed: pose(23, 81, "snack", 2),
  cuddle: pose(46, 84, "hug", 11, 3),
  play: pose(48, 78, "hop", 13, 4),
  sleep: pose(9, 56, "sleep"),
};

// Dedicated furniture anchors. Leave the desktop companion's spot vacant.
export const beds: Record<Member, Pose> = {
  navely: pose(50, 85, "sleep"),
  jeongvely: pose(8, 55, "sleep"),
  movely: pose(23, 84, "sleep"),
  savely: pose(39, 51, "sleep"),
  jively: pose(64, 69, "sleep"),
  mively: pose(56, 51, "sleep"),
  davely: pose(92, 55, "sleep"),
  chaevely: pose(36, 69, "sleep"),
  tzuvely: pose(77, 84, "sleep"),
};

export function houseLight(hour: number) {
  if (hour < 6 || hour >= 20) return "night";
  return hour >= 17 ? "dusk" : "day";
}

// Leave the cushions of non-participants undisturbed during a manual scene.
const nightStage: Record<typeof stories[number]["name"], Partial<Record<Member, [number, number]>>> = {
  "2WICE": { navely: [19, 62], jeongvely: [8, 55] },
  MiSaMo: { movely: [11, 89], savely: [23, 89], mively: [35, 89] },
  SaTzu: { savely: [74, 86], tzuvely: [81, 86] },
  豆彩: { davely: [74, 54], chaevely: [86, 55] },
};

export function storyPose(story: typeof stories[number], member: Member, night: boolean) {
  const part = (story.cast as Partial<Record<Member, Pose>>)[member];
  const anchor = night && nightStage[story.name][member];
  return part && anchor ? { ...part, x: anchor[0], y: anchor[1] } : part;
}
