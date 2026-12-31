import { convertFileSrc } from "@tauri-apps/api/core";
import type { PetSummary } from "./appTypes";
import { getPetActionConfig, PET_ACTION_CONFIGS } from "./petActionConfigs";

export const paradeInterval = 300_000;
export const approach = 1050;
export const salute = 1440;
export const crossing = 6600;
export const interval = 630;

export function paradeTeam(pets: PetSummary[], leader: PetSummary) {
  const members = Object.keys(PET_ACTION_CONFIGS)
    .map(slug => pets.find(p => p.builtIn && p.slug === slug))
    .filter((p): p is PetSummary => !!p && p.id !== leader.id);
  return [leader, ...members].slice(0, 9);
}

// Each pose specifies the source cell, lift, lean and vertical stretch.
// The toe pivot keeps the contact frames on the taskbar during anticipation.
type Pose = [row: number, column: number, lift: number, tilt: number, stretch: number];
const greeting: Pose[] = [
  [3, 0, 0, 0, .93], [3, 1, 3, -5, 1.04], [3, 2, 11, -9, 1],
  [3, 2, 5, 3, 1.02], [3, 1, 0, 6, .97], [3, 2, 6, -7, 1.03],
  [3, 1, 1, 4, 1], [3, 2, 5, -6, 1.02], [3, 0, 0, -5, .86],
];
const strides: Pose[] = [
  [2, 0, 0, -6, .94], [2, 1, 3, -8, 1.02], [2, 2, 8, -9, 1.03],
  [2, 3, 11, -7, 1], [2, 4, 8, -5, .99], [2, 5, 4, -4, .98],
  [2, 6, 0, -5, .94], [2, 7, 1, -7, .97],
];

export const cell = 256;

export async function makeParadeFrames(pet: PetSummary) {
  const image = new Image();
  image.src = /^(https?:|data:|blob:|asset:|\/)/i.test(pet.spritePath)
    ? pet.spritePath : convertFileSrc(pet.spritePath);
  await image.decode();
  const atlas = document.createElement("canvas");
  const poses = [...greeting, ...strides, [0, 0, 0, 0, 1] as Pose];
  atlas.width = cell * poses.length;
  atlas.height = cell;
  const ctx = atlas.getContext("2d")!;
  const w = image.naturalWidth / pet.gridColumns;
  const h = image.naturalHeight / pet.gridRows;
  const color = getPetActionConfig(pet.slug).accentColor;
  poses.forEach(([row, col, lift, tilt, stretch], index) => {
    ctx.save();
    ctx.translate(index * cell + cell / 2, cell);
    ctx.beginPath();
    ctx.rect(-128, -256, 256, 256);
    ctx.clip();
    ctx.save();
    ctx.translate(0, 6 - lift);
    ctx.rotate(tilt * Math.PI / 180);
    ctx.scale(1 / Math.sqrt(stretch), stretch);
    ctx.drawImage(image, col * w, row * h, w, h, -96, -208, 192, 208);
    ctx.restore();
    ctx.fillStyle = color;
    if (row === 3 && col > 0) {
      // A little heart rises from the waving paw on each beat.
      ctx.translate(87, -108 - (index % 3) * 18);
      ctx.rotate(.21);
      ctx.beginPath();
      ctx.moveTo(0, 9);
      ctx.bezierCurveTo(-24, -6, -7, -18, 0, -8);
      ctx.bezierCurveTo(7, -18, 24, -6, 0, 9);
      ctx.fill();
    }
    if (row === 2) {
      for (let dot = 0; dot < 3; dot++) {
        const age = (col + dot * 3) % 8;
        ctx.globalAlpha = .7 - age * .08;
        ctx.beginPath();
        ctx.ellipse(50 + age * 10, -6 - age * 3, 8 - age, 4 - age / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  });
  return atlas;
}

export function paradePose(time: number, index: number, width: number, height: number,
  size: number, origin: number[]) {
  const start = width - size * .48;
  const elapsed = time - approach - salute - interval * index;
  if (index === 0 && time < approach) {
    const t = time / approach;
    const ease = t * t * (3 - 2 * t);
    return {
      x: origin[0] + (start - origin[0]) * ease,
      y: origin[1] + (height - origin[1]) * ease - Math.sin(t * Math.PI) * size * .42,
      frame: greeting.length + strides.length,
    };
  }
  if (index === 0 && elapsed < 0) {
    return { x: start, y: height, frame: Math.floor((time - approach) / salute * greeting.length) };
  }
  if (elapsed < 0 || elapsed >= crossing) return null;
  const from = index === 0 ? start : width + size / 2;
  return {
    x: from - (from + size / 2) * elapsed / crossing,
    y: height,
    frame: greeting.length + Math.floor(elapsed / 83) % strides.length,
  };
}
