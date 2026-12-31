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
  navely: [pose(18, 45, "mirror", 0), pose(25, 82, "hop", 11, 3), pose(29, 75, "dance", undefined, 4)],
  jeongvely: [pose(10, 45, "tidy", 11), pose(22, 68, "sweep", 1), pose(13, 68, "tuck", 11)],
  movely: [pose(37, 86, "dance", 13, 4), pose(42, 65, "snack", 2), pose(45, 84, "stepTurn", undefined, 3)],
  savely: [pose(53, 57, "sway", 3), pose(50, 59, "hug", 11, 3), pose(54, 57, "hop", 3)],
  jively: [pose(77, 68, "sing", 4, 3), pose(75, 79, "dance", 13, 4), pose(77, 69, "call", 4, 3)],
  mively: [pose(60, 57, "game", 5), pose(64, 57, "stepTurn", 15), pose(61, 57, "bow", undefined, 3)],
  davely: [pose(70, 58, "keys", 13), pose(70, 65, "peek", undefined, 3), pose(71, 60, "rap", 4)],
  chaevely: [pose(87, 67, "draw", 7), pose(86, 71, "write", 14), pose(87, 67, "draw", 7)],
  tzuvely: [pose(96, 64, "water", 8), pose(93, 73, "pet"), pose(91, 78, "aim", 10, 3)],
};

export const members = Object.keys(routines) as Member[];
export const stories = [
  { name: "2WICE", cast: { navely: pose(19, 68, "hop", 11, 4), jeongvely: pose(12, 68, "sweep", 1) },
    zh: "抱枕又乱啦！定延来收拾", en: "A little pillow trouble" },
  { name: "MiSaMo", cast: { movely: pose(51, 84, "dance", 13, 4), savely: pose(57, 84, "dance", undefined, 4), mively: pose(63, 84, "dance", 15, 4) },
    zh: "客厅里的三人舞", en: "Living room dance trio" },
  { name: "SaTzu", cast: { savely: pose(54, 81, "hug", 11, 3), tzuvely: pose(58, 81, "shy", undefined, 6) },
    zh: "偷袭成功！一个大大的拥抱", en: "A surprise hug" },
  { name: "豆彩", cast: { davely: pose(70, 58, "keys", 13), chaevely: pose(76, 74, "rap", 12) },
    zh: "钢琴和节拍的默契合奏", en: "Piano and beats" },
] as const;

export function availableStories(home: Member[]) {
  return stories.filter(story => Object.keys(story.cast).every(key => home.includes(key as Member)));
}

export const activities = {
  feed: pose(41, 66, "snack", 2),
  cuddle: pose(53, 84, "hug", 11, 3),
  play: pose(55, 84, "hop", 13, 4),
  sleep: pose(15, 46, "sleep"),
};

// Dedicated furniture anchors. Leave the desktop companion's spot vacant.
export const beds: Record<Member, Pose> = {
  navely: pose(5.9, 46, "sleep"),
  jeongvely: pose(10.6, 46, "sleep"),
  movely: pose(15.2, 46, "sleep"),
  savely: pose(20, 46, "sleep"),
  jively: pose(24.6, 46, "sleep"),
  mively: pose(9, 70, "sleep"),
  davely: pose(13.1, 70, "sleep"),
  chaevely: pose(17.3, 70, "sleep"),
  tzuvely: pose(21.5, 70, "sleep"),
};

export function houseLight(hour: number) {
  if (hour < 6 || hour >= 20) return "night";
  return hour >= 17 ? "dusk" : "day";
}

export function storyPose(story: typeof stories[number], member: Member) {
  return (story.cast as Partial<Record<Member, Pose>>)[member];
}
