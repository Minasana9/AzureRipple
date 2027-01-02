import { beds, members, stories, type Story, type Member, type Pose } from "./lovelyHouse";

export const tickMs = 500;
const actions = {
  mount: ["跳上琴凳", "Hopping onto the piano bench"],
  dismount: ["跳下琴凳", "Hopping off the piano bench"],
  sofa: ["窝在沙发上休息", "Relaxing on the sofa"],
  leap: ["跳上沙发", "Jumping onto the sofa"],
  shy: ["害羞地靠在一起", "Snuggling up"], rap: ["跟着钢琴打节拍", "Keeping the beat"],
  rest: ["在休息", "Resting"], walk: ["在散步", "Walking"],
  bounce: ["在床上蹦跳", "Bouncing on the bed"], mirror: ["在照镜子", "Checking the mirror"], sweep: ["在扫地", "Sweeping"],
  tuck: ["在铺被子", "Making the bed"], hug: ["抱着心爱的抱枕", "Hugging a cushion"],
  sneak: ["悄悄拿走了抱枕", "Borrowing a cushion"], chase: ["在追抱枕", "Chasing the cushion"],
  fridge: ["打开冰箱找蛋糕", "Looking for cake"], take: ["拿出草莓蛋糕", "Taking the cake"],
  carry: ["端着蛋糕去餐桌", "Carrying cake to the table"], snack: ["在吃草莓蛋糕", "Eating cake"],
  share: ["来分一口蛋糕", "Sharing the cake"], full: ["吃饱了揉揉肚子", "Rubbing a full tummy"],
  keys: ["在弹钢琴", "Playing piano"], listen: ["在听琴声", "Listening to the piano"],
  dance: ["跟着琴声跳舞", "Dancing to the piano"], sing: ["在唱歌", "Singing"],
  record: ["在挑唱片", "Picking a record"], game: ["在打游戏", "Gaming"],
  slump: ["输了一局，趴在桌上", "Lost a round, taking a break"], hop: ["过关啦", "Level cleared"],
  draw: ["在画画", "Painting"], show: ["展示新画", "Showing the painting"],
  admire: ["在欣赏新画", "Admiring the painting"], pet: ["在陪小狗玩", "Playing with the puppy"],
  water: ["在给花浇水", "Watering the flowers"], bloom: ["在看花开", "Watching flowers bloom"],
};
type Activity = keyof typeof actions;
export type Step = Pose & { motion: Activity; duration: number; bite?: number; bed?: Member; story?: Story };
type Track = { steps: Step[]; left: number; round: number; rumpled?: boolean };
export type Day = Partial<Record<Member, Track>>;

export function describe(pose: Step, zh: boolean) {
  if (pose.story) {
    const group = pose.story;
    return group.name + " · " + (zh ? group.zh : group.en);
  }
  return actions[pose.motion][zh ? 0 : 1];
}

// Floor anchors in the 1600 × 534 panorama. The side table occupies x=45.5–48%, y=53–61.5%.
const fridgeFloor = [37.8, 60.5] as const;
const cakeSpot = [44.5, 62] as const;
const seats: Record<Member, [number, number]> = {
  navely: [18, 46], jeongvely: [13, 69], movely: [47.4, 66.5], savely: [54, 57],
  jively: [77, 68], mively: [58, 57], davely: [70.7, 57], chaevely: [87, 67], tzuvely: [94, 71],
};

export function startDay(home: Member[], random = Math.random): Day {
  const day: Day = {};
  for (const id of home) {
    const [x, y] = seats[id];
    const duration = id === "movely" ? 3 : 3 + Math.floor(random() * 18);
    day[id] = { steps: [{ x, y, motion: "rest", row: 0, duration }], left: duration, round: 0, rumpled: beds[id].y > 60 };
  }
  return day;
}

// Each track ends with an interruptible rest. Only resting friends can accept an invitation.
function plan(day: Day, id: Member, random: () => number, origin?: Pose) {
  const track = day[id]!;
  let { x, y } = origin ?? track.steps[0];
  const steps: Step[] = [];
  const act = (motion: Activity, duration: number, item?: number, row = 0, bite?: number, bed?: Member) => {
    steps.push({ x, y, motion, duration, item, row, bite, bed });
  };
  function segment(toX: number, toY: number, item?: number, motion: Activity = "walk") {
    const distance = Math.hypot(toX - x, (toY - y) / 3);
    if (!distance) return;
    const row = toX < x ? 2 : 1;
    x = toX;
    y = toY;
    act(motion, Math.max(2, Math.ceil(distance / (motion === "chase" || motion === "sneak" ? 6 : 3.6))), item, row);
  }
  function go(toX: number, toY: number, item?: number, motion: Activity = "walk") {
    if (x === toX && y === toY) return;
    if (id === "davely") {
      const [benchX, benchY] = seats.davely;
      if (x === benchX && y === benchY) {
        segment(67, 70, undefined, "dismount");
      }
      if (toX === benchX && toY === benchY) {
        segment(67, 70);
        segment(benchX, benchY, undefined, "mount");
        return;
      }
    }
    // Approach the kitchen below the side table, including the return from sharing cake.
    if (Math.min(x, toX) < 45.5 && Math.max(x, toX) > 48 && Math.min(y, toY) < 63) {
      segment(46.8, 64.5, item, motion);
    }
    // Keep crossings well clear of the coffee table's 53.25%..63.63% footprint.
    const crosses = (y <= 70 && toY >= 78) || (toY <= 70 && y >= 78);
    if (crosses && Math.max(x, toX) > 50 && Math.min(x, toX) < 66.5) {
      const aisle = x + toX < 117 ? 49.4 : 67.4;
      const outward = y < toY;
      if (Math.abs(x - aisle) > 1) segment(aisle, outward ? 67 : 81, item, motion);
      if (Math.abs(toX - aisle) > 1) segment(aisle, outward ? 81 : 67, item, motion);
    }
    segment(toX, toY, item, motion);
  }
  function finish(invited = false) {
    go(...seats[id]);
    act("rest", 6 + Math.floor(random() * 14));
    day[id] = { ...track, steps, left: steps[0].duration, round: track.round + (invited ? 0 : 1) };
  }
  function perform(story: Story, pose: Pose & { motion: Activity }) {
    steps.push({ ...pose, duration: 10, story });
  }
  return { act, go, finish, perform, elapsed: () => steps.reduce((sum, step) => sum + step.duration, 0) };
}

function begin(day: Day, id: Member, random: () => number, lively: boolean) {
  const { act, go, finish, elapsed } = plan(day, id, random);
  const invite = (friend: Member) => isResting(day[friend])
    ? plan(day, friend, random) : undefined;
  const round = day[id]!.round;
  switch (id) {
    case "movely": {
      // Leave the first post-cake rest open for group invitations.
      if (round % 4 === 1) {
        // Walk cleanly around the coffee table outside its 53.25%..63.63% footprint.
        go(49.4, 68);
        act("rest", 2);
        go(49.4, 80);
        go(59, 83);
        go(67.4, 79);
        go(67.4, 67);
        go(62.45, 57, undefined, "leap");
        act("sofa", 7);
        go(67.4, 66);
        go(49.4, 66);
        break;
      }
      const pianist = lively && round % 2 ? invite("davely") : undefined;
      if (pianist) {
        pianist.act("keys", 18, 13);
        pianist.finish(true);
        act("listen", 3, undefined, 3);
        go(49, 83);
        go(55, 86);
        act("dance", 8, 13, 4);
        go(49, 83);
      } else {
        go(...fridgeFloor);
        act("fridge", 4, undefined, 3);
        act("take", 2, 2);
        go(...cakeSpot, 2, "carry");
        const guest = random() < .72 ? invite("savely") : undefined;
        if (guest) {
          guest.act("rest", elapsed() - 1);
          guest.go(48.8, 65);
          guest.act("share", 3, undefined, 3);
          guest.act("snack", 4, 2, 0, 1);
          guest.act("full", 3);
          guest.finish(true);
        }
        for (const bite of [0, 1, 2]) act("snack", 3, 2, 0, bite);
        act("full", 5);
      }
      break;
    }
    case "navely": {
      act("mirror", 6);
      const friend = invite("savely");
      if (friend) {
        go(28, 60);
        go(27, 90);
        go(48, 90);
        go(51, 69);
        act("sneak", 2, 11);
        friend.act("hug", elapsed() - 2, 11);
        friend.act("chase", 3, undefined, 3);
        for (const [x, y] of [[48, 90], [27, 90], [24, 75]]) {
          go(x, y, 11, "sneak");
          friend.go(y < 90 ? 27 : x + 4, y, undefined, "chase");
        }
        act("rest", 3);
        friend.act("hug", 4, 11, 3);
        friend.go(34, 90, 11);
        friend.go(48, 90, 11);
        friend.finish(true);
      } else if (!day.navely?.rumpled) {
        go(beds.navely.x, 51);
        act("bounce", 5, undefined, 4, undefined, "navely");
      }
      break;
    }
    case "jeongvely": {
      const target = (["chaevely", "mively", "tzuvely", "navely"] as const)
        .find(owner => day[owner]?.rumpled);
      if (target) {
        const bed = beds[target];
        if (bed.y < 60) go(5, 77);
        go(bed.x - 1.55, bed.y + 11);
        act("tuck", 6, undefined, 0, undefined, target);
        if (bed.y < 60) go(5, 77);
      } else {
        go(12, 84, 1);
        act("sweep", 6, 1);
        go(22, 84, 1);
        act("sweep", 5, 1);
      }
      break;
    }
    case "savely":
      act("hug", 5, 11);
      go(50, 60, 11);
      act("hug", 4, 11, 3);
      break;
    case "mively":
      go(65.7, 71);
      act("game", 8 + Math.floor(random() * 6), 5);
      if (random() < .6) act("slump", 6, undefined, 5);
      else act("hop", 4, 5, 4);
      break;
    case "davely":
      if (round && random() < .4) {
        go(67, 70, 13);
        act("listen", 5, 12);
      } else act("keys", 9, 13);
      break;
    case "jively":
      act("record", 4, 12);
      if (random() < .35) {
        act("listen", 8, 12);
        break;
      }
      go(74, 83, 4);
      act("sing", 10, 4, 3);
      break;
    case "chaevely": {
      go(87, 61, 14);
      act("draw", 9, 14);
      const visitor = invite("jively");
      if (visitor) {
        visitor.act("rest", elapsed() - 3);
        visitor.go(83, 72);
        visitor.act("admire", 8, undefined, 3);
        visitor.finish(true);
      }
      const neighbor = invite("tzuvely");
      if (neighbor) {
        neighbor.act("pet", elapsed() - 2);
        neighbor.go(92, 74);
        neighbor.act("admire", 7, undefined, 3);
        neighbor.finish(true);
      }
      act("show", 7, 7, 3);
      break;
    }
    case "tzuvely":
      if (round && random() < .45) {
        go(91, 78, 10);
        act("pet", 9, 10);
        break;
      }
      act("pet", 5);
      go(94.5, 59, 8);
      act("water", 7, 8);
      act("bloom", 5, undefined, 3);
      break;
  }
  finish();
}

// A completed activity can invite idle friends. Reserve their routes together
// so the last arrival and the first beat happen on the same tick.
function inviteGroup(day: Day, story: Story, source: Member, origin: Pose, random: () => number) {
  const actors = Object.entries(story.cast) as [Member, Pose & { motion: Activity }][];
  if (!actors.every(([id]) => id === source || isResting(day[id]))) return false;
  const routes = actors.map(([id, pose]) => {
    const route = plan(day, id, random, id === source ? origin : undefined);
    route.go(pose.x, pose.y);
    return { route, pose };
  });
  const arrival = Math.max(...routes.map(({route}) => route.elapsed()));
  for (const { route, pose } of routes) {
    const wait = arrival - route.elapsed();
    if (wait) route.act("rest", wait);
    route.perform(story, pose);
    route.finish(true);
  }
  return true;
}

function isResting(track?: Track) {
  return track?.steps.length === 1 && track.steps[0].motion === "rest";
}

export function advanceDay(previous: Day, random = Math.random, lively = true): Day {
  const day = { ...previous };
  for (const id of members) {
    const track = day[id];
    if (!track) continue;
    const { bed, motion } = track.steps[0];
    if (track.left === 1 && bed && day[bed]) {
      day[bed] = { ...day[bed], rumpled: motion === "bounce" };
    }
    const current = day[id]!;
    if (track.left > 1) day[id] = { ...current, left: track.left - 1 };
    else if (track.steps.length > 1) {
      const steps = track.steps.slice(1);
      day[id] = { ...current, steps, left: steps[0].duration };
    } else begin(day, id, random, lively);
  }
  if (!lively || members.some(id => day[id]?.steps.some(step => step.story))) return day;
  for (const source of members) {
    const track = previous[source];
    if (!track || track.left !== 1 || track.steps[0].story) continue;
    const trigger = track.steps[0].motion;
    const story = stories.find(candidate => candidate.trigger === trigger);
    if (!story) continue;
    // When the initiator joins in, start from the completed pose, not the
    // destination of its next walk back home.
    if (inviteGroup(day, story, source, track.steps[0], random)) break;
  }
  return day;
}

export type HouseProp = "fridge" | "record" | "puppy";

export function triggerProp(
  previous: Day,
  prop: HouseProp,
  random = Math.random,
): { day: Day; actor?: Member } {
  const day: Day = { ...previous };
  const preferred: Member[] =
    prop === "fridge"
      ? ["movely", "savely", "navely"]
      : prop === "record"
        ? ["jively", "davely", "movely"]
        : ["tzuvely", "chaevely", "savely"];
  const actor =
    preferred.find((id) => isResting(day[id])) ??
    members.find((id) => isResting(day[id]));
  if (!actor) return { day };

  const route = plan(day, actor, random);
  if (prop === "fridge") {
    route.go(...fridgeFloor);
    route.act("fridge", 3, undefined, 3);
    route.act("take", 2, 2);
    route.go(...cakeSpot, 2, "carry");
    route.act("snack", 4, 2, 0, 1);
    route.act("full", 3);
  } else if (prop === "record") {
    route.go(77, 68);
    route.act("record", 4, 12);
    route.act("listen", 6, 12);
  } else {
    route.go(92.5, 73);
    route.act("pet", 7);
  }
  route.finish(true);
  return { day, actor };
}
