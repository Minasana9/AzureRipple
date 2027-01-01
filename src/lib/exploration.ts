export type ExplorationPrefs = {
  windowRest: boolean;
  cursorHug: boolean;
  idleSeconds: number;
  restSeconds: number;
};

export const defaultExploration: ExplorationPrefs = {
  windowRest: true, cursorHug: true, idleSeconds: 60, restSeconds: 90,
};

export type Point = [number, number];
export type Sample = {
  cursor: Point;
  pressed: boolean;
  edge: [number, number, number] | null;
  area: number[];
  scale: number;
};
export type Start = { sample: Sample; idle: number; delay: number; mode: "edge" | "cursor" };
export type Pose = {
  at: Point;
  motion: "look" | "jump" | "duck" | "peek" | "reach" | "run" | "hug" | "sleep" | "fall" | "land" | "release" | "startle";
  direction: number;
  progress: number;
};

// Reserve the same short approach for every idle setting.
export const approachMs = 2400;

export function distance(a: Point, b: Point) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function cursorFits(s: Sample, h: number) {
  const [x, y] = s.cursor;
  const size = h * s.scale;
  return x >= size * .45 && x <= s.area[2] - size * .45 &&
    y >= size * .72 && y <= s.area[3] - size * .29;
}

function between(a: Point, b: Point, t: number, lift = 0): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * lift * t * (1 - t)];
}

// One trip owns its original monitor and home position. No OS window is moved.
export function trip(start: Start, home: Point, size: number) {
  const first = start.sample;
  let last = first.cursor;
  let still = -start.idle;
  let mode: Start["mode"] | "return" = start.mode;
  let since = 0;
  let from = home;
  let at = home;
  let reaction: Pose["motion"] = "jump";
  let movedAt: number | undefined;
  let previousTime = 0;
  let embraced = false;
  let direction = 1;

  return (s: Sample, time: number): Pose | null => {
    if (s.scale !== first.scale || s.area.some((v, i) => v !== first.area[i])) return null;
    const delta = distance(s.cursor, last);
    const speed = delta / Math.max(35, time - previousTime);
    previousTime = time;
    if (delta > 1 || s.pressed) {
      still = time;
      last = s.cursor;
    }
    function pose(motion: Pose["motion"], position: Point, progress = 0): Pose {
      at = position;
      return { at, motion, direction, progress };
    }
    function leave(why: Pose["motion"]) {
      mode = "return";
      reaction = why;
      from = at;
      since = time;
    }
    if (mode === "edge") {
      if (!s.edge || s.edge[0] !== first.edge?.[0]) {
        leave("fall");
      } else if (time - still >= start.delay - approachMs && cursorFits(s, size / s.scale)) {
        mode = "cursor";
        from = at;
        since = time;
      } else if (time >= 30000) {
        leave("jump");
      } else {
        const seat: Point = [s.edge[1], s.edge[2]];
        direction = Math.sign(seat[0] - home[0]) || 1;
        if (time < 420) return pose("look", home, time / 420);
        if (time < 1350) {
          const t = (time - 420) / 930;
          return pose("jump", between(home, seat, t, Math.min(size * .7, seat[1] * .24)), t);
        }
        if (time < 1550) return pose("duck", seat, (time - 1350) / 200);
        return pose("peek", seat, ((time - 1550) % 6000) / 6000);
      }
    }
    if (mode === "cursor") {
      const idle = time - still;
      const goal: Point = [s.cursor[0], s.cursor[1] + size * (59 / 208)];
      if (s.pressed) leave(embraced ? "release" : "jump");
      else if (!cursorFits(s, size / s.scale)) leave(embraced ? "startle" : "jump");
      else if (delta > 1 || movedAt !== undefined) {
        if (!embraced) leave("jump");
        else if (speed > .65 * s.scale || delta > size * .3) leave("startle");
        else {
          movedAt ??= time;
          if (time - movedAt < 340) return pose("hug", between(at, goal, .5), 1);
          leave("release");
        }
      } else {
        direction = Math.sign(goal[0] - from[0]) || 1;
        const t = Math.min(1, Math.max(0, (idle - start.delay + approachMs) / approachMs));
        if (t < 1) {
          // Cruise immediately and brake smoothly over the final quarter.
          const brake = Math.max(0, t - .75);
          const position = between(from, goal, (t - 2 * brake * brake) / .875);
          const remaining = start.delay - idle;
          if (remaining < 360) return pose("reach", position, 1 - remaining / 360);
          return pose("run", position, t);
        }
        embraced = true;
        if (idle >= start.delay + 60000) leave("release");
        else if (idle < start.delay + 30000) return pose("hug", goal, Math.min(1, (idle - start.delay) / 500));
        else return pose("sleep", goal);
      }
    }
    const age = time - since;
    const landing: Point = [from[0], Math.max(from[1], Math.min(s.area[3] - 4, home[1]))];
    if (reaction === "fall") {
      if (age < 460) return pose("fall", between(from, landing, (age / 460) ** 2), age / 460);
      if (age < 1200) return pose("land", landing, (age - 460) / 740);
    }
    const pause = reaction === "fall" ? 1200 : reaction === "jump" ? 360 : 600;
    if (age < pause) return pose(reaction === "jump" ? "look" : reaction, from, age / pause);
    const t = (age - pause) / 870;
    if (t >= 1) return null;
    const origin = reaction === "fall" ? landing : from;
    direction = Math.sign(home[0] - origin[0]) || 1;
    return pose("jump", between(origin, home, t, size * .45), t);
  };
}
