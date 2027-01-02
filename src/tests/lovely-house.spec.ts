import { type Browser, expect, test } from "@playwright/test";
import { azureripple, createAppHarness } from "./app-harness";
import { advanceDay, startDay, triggerProp } from "../lib/houseRoutines";
import { availableStories, houseLight, members } from "../lib/lovelyHouse";

test("only groups whose members are home can play together", () => {
  expect(availableStories(members)).toHaveLength(4);
  expect(availableStories(members.filter(id => id !== "savely")).map(group => group.name))
    .toEqual(["2WICE", "豆彩"]);
});

async function openHouse(browser: Browser, hour: number, fixedRandom?: number) {
  const pets = members.map(slug => ({
    ...azureripple, slug, builtIn: true, id: "system:" + slug, displayName: slug.toUpperCase(),
    spritePath: "/pets/" + slug + ".webp", gridColumns: 8,
    gridRows: ["mively", "davely", "chaevely", "tzuvely"].includes(slug) ? 9 : 11,
  }));
  const harness = await createAppHarness(browser, {
    windowSizes: {settings: {width: 1060, height: 720}},
    state: {
      pets, currentPetId: pets[0].id, locale: "zh-CN", localePreference: "zh-CN",
      onboardingComplete: true, petWindowSize: 40, agentMessageVisible: true,
    },
  });
  const page = await harness.openPage("settings");
  if (fixedRandom !== undefined) await page.evaluate(value => { Math.random = () => value; }, fixedRandom);
  await page.clock.install({ time: new Date(2027, 0, 1, hour) });
  await page.getByRole("tab", {name:"小屋"}).click();
  const button = (name: string) => page.getByRole("button", {name, exact:true});
  return { harness, page, button };
}

test("light follows the local clock", () => {
  expect([5, 6, 16, 17, 19, 20].map(houseLight)).toEqual(["night", "day", "day", "dusk", "dusk", "night"]);
});

test("only the tapped resident wakes, falls asleep again and gets up at sunrise", async ({browser}) => {
  const { harness, page, button } = await openHouse(browser, 5);
  const sleeping = page.locator('button[aria-description="打瞌睡中，点击叫醒"]');
  await expect(sleeping).toHaveCount(8);
  await button("MOVELY").click();
  await expect(sleeping).toHaveCount(7);
  await expect(button("MOVELY")).not.toHaveAccessibleDescription(/打瞌睡/);
  await expect(button("MOVELY")).toHaveAccessibleDescription("正在揉眼睛");
  for (const [elapsed, label] of [[1150, "正在掀被子"], [1000, "正在下床"], [900, "正在整理床铺"]] as const) {
    await page.clock.fastForward(elapsed);
    await expect(button("MOVELY")).toHaveAccessibleDescription(label);
    await expect(sleeping).toHaveCount(7);
  }
  await page.clock.fastForward(1600);
  await expect(button("MOVELY")).toHaveAccessibleDescription("");
  await page.clock.fastForward(31000);
  await expect(sleeping).toHaveCount(8);
  await page.clock.fastForward(3600000);
  await expect(sleeping).toHaveCount(0);
  await harness.context.close();
});

test("the house swaps the active pet and sends a parade request without a scene picker", async ({browser}) => {
  const { harness, page, button } = await openHouse(browser, 14);
  await expect(button("NAVELY")).toHaveCount(0);
  await button("MOVELY").click();
  for (const label of ["投喂","互动","玩耍","睡觉"]) {
    await expect(button(label)).toHaveCount(0);
  }
  await expect(button("互动彩蛋")).toHaveCount(0);
  await button("让 MOVELY 陪我").click();
  await expect(button("NAVELY")).toBeVisible();
  await expect(button("MOVELY")).toHaveCount(0);
  await button("九人集合").click();
  await expect.poll(() => harness.invocations("plugin:event|emit_to").some(
    call => call.args.event === "parade-request",
  )).toBe(true);
  await harness.context.close();
});

test("choose a companion directly from the house list or cancel", async ({browser}) => {
  const { harness, page, button } = await openHouse(browser, 14);
  const dialog = page.getByRole("dialog");
  await button("让谁来陪我").click();
  await expect(dialog.getByRole("button", { name: "NAVELY" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "取消" }).click();
  await expect(dialog).not.toBeVisible();
  await button("让谁来陪我").click();
  await dialog.getByRole("button", { name: "MIVELY" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(button("MIVELY")).toHaveCount(0);
  await expect(button("NAVELY")).toBeVisible();
  await harness.context.close();
});

test("keepsakes include the desktop companion and scene overrides leave the clock intact", async ({browser}) => {
  const { harness, page, button } = await openHouse(browser, 14);
  const scene = page.getByRole("combobox", {name: "小屋场景"});
  await scene.selectOption("rain");
  await button("找一找").click();
  for (const slug of members) {
    await button(slug.toUpperCase() + " 的物件").click();
    await expect(page.getByRole("status").filter({hasText: slug.toUpperCase()})).toBeVisible();
  }
  await button("冰箱上的合照").click();
  await expect(page.getByText("冰箱上贴着大家的第一张合照")).toBeVisible();
  await button("找一找").click();
  await expect(button("冰箱上的合照")).toHaveCount(0);
  await scene.selectOption("night");
  await expect(button("MOVELY")).toHaveAccessibleDescription(/打瞌睡/);
  await scene.selectOption("auto");
  await expect(button("MOVELY")).not.toHaveAccessibleDescription(/打瞌睡/);
  await harness.context.close();
});

test("panorama supports zoom, drag and room shortcuts without disturbing sleepers", async ({ browser }) => {
  const { harness, page, button } = await openHouse(browser, 22);
  const zoom = page.getByLabel("缩放比例");
  await expect(button("卧室")).toHaveAttribute("aria-pressed", "true");
  await button("全景").click();
  await expect(zoom).toHaveText("100%");
  await button("客厅").click();
  const frame = page.getByRole("region", {name: /小屋全景/});
  await frame.hover({position: {x: 180, y: 130}});
  await page.mouse.wheel(0, -100);
  await expect(zoom).toHaveText("229%");
  await button("阳台").click();
  await frame.hover({position: {x: 100, y: 100}});
  await page.mouse.down();
  await page.mouse.move(640, 210, {steps: 8});
  await page.mouse.up();
  await expect(button("阳台")).toHaveAttribute("aria-pressed", "false");
  await button("卧室").click();
  await expect(button("MOVELY")).toHaveAccessibleDescription(/打瞌睡/);
  await button("MOVELY").click();
  await expect(button("MOVELY")).toHaveAccessibleDescription("正在揉眼睛");
  await harness.context.close();
});

test("cake goes from fridge to table, and sleep interrupts the routine", async ({browser}) => {
  const { harness, page, button } = await openHouse(browser, 14);
  const mo = button("MOVELY");
  for (const [ms, description] of [
    [3500, "打开冰箱找蛋糕"], [2000, "拿出草莓蛋糕"], [1000, "端着蛋糕去餐桌"],
    [1000, "在吃草莓蛋糕"], [4500, "吃饱了揉揉肚子"],
  ] as const) {
    await page.clock.runFor(ms);
    await expect(mo).toHaveAccessibleDescription(description);
  }
  await page.getByRole("combobox", {name: "小屋场景"}).selectOption("night");
  await expect(mo).toHaveAccessibleDescription(/打瞌睡/);
  await harness.context.close();
});

test("MIVELY can be selected while gaming and returns to rest after the round", async ({ browser }) => {
  const { harness, page, button } = await openHouse(browser, 14, .5);
  const mi = button("MIVELY");
  await page.clock.runFor(8300);
  await expect(mi).toHaveAccessibleDescription("在打游戏");
  await mi.click();
  await expect(mi).toHaveAttribute("aria-pressed", "true");
  await page.clock.runFor(10500);
  await expect(mi).toHaveAccessibleDescription("在休息");
  await harness.context.close();
});

test("MOVELY takes a sofa break after cake and resumes her routine", () => {
  const random = () => .5;
  let day = startDay(["movely"], random);
  const motions: string[] = [];
  for (let tick = 0; tick < 110; tick++) {
    const motion = day.movely!.steps[0].motion;
    if (motions[motions.length - 1] !== motion) motions.push(motion);
    day = advanceDay(day, random);
  }
  const full = motions.indexOf("full");
  expect(full).toBeGreaterThan(0);
  expect(motions.slice(full, full + 11)).toEqual([
    "full", "walk", "rest", "walk", "rest", "walk", "leap", "sofa", "walk", "rest", "walk",
  ]);
});

test("DAVELY hops off the stool before listening and back on before resting", () => {
  const random = () => .1;
  let day = startDay(["davely"], random);
  const sequence: string[] = [];
  for (let tick = 0; tick < 40; tick++) {
    day = advanceDay(day, random);
    const motion = day.davely!.steps[0].motion;
    if (motion !== sequence[sequence.length - 1]) sequence.push(motion);
  }
  const off = sequence.indexOf("dismount");
  expect(off).toBeGreaterThan(0);
  expect(sequence.slice(off, off + 4)).toEqual(["dismount", "listen", "mount", "rest"]);
});

test("friends join only while available, and absent residents never appear", () => {
  const random = () => .5;
  let day = startDay(["movely", "savely"], random);
  const bites = new Set<number>();
  let shared = false;
  for (let t = 0; t < 28; t++) {
    day = advanceDay(day, random);
    const mo = day.movely!.steps[0];
    if (mo.bite !== undefined) bites.add(mo.bite);
    if (day.savely!.steps[0].motion === "share") {
      expect(mo.motion).toBe("snack");
      shared = true;
    }
  }
  expect(shared).toBe(true);
  expect([...bites]).toEqual([0, 1, 2]);
  expect(Object.keys(day)).toEqual(["movely", "savely"]);
});

test("the nine routines can meet, finish, and return to their own activities", () => {
  let seed = 1;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let day = startDay(members, random);
  const seen = new Set<string>();
  for (let t = 0; t < 1200; t++) {
    day = advanceDay(day, random);
    for (const id of members) seen.add(day[id]!.steps[0].motion);
    const mo = day.movely!.steps[0];
    if (mo.story?.name === "MiSaMo") {
      expect(day.mively!.steps[0].motion).toBe("dance");
      expect(day.savely!.steps[0].motion).toBe("dance");
    } else if (mo.motion === "dance") expect(day.davely!.steps[0].motion).toBe("keys");
  }
  for (const id of members) expect(day[id]!.round).toBeGreaterThan(1);
  for (const action of ["sneak", "chase", "sweep", "slump", "dance", "sing", "admire", "bloom"])
    expect(seen.has(action), action).toBe(true);
});

test("the helper only smooths a loose quilt after reaching that bed", () => {
  const random = () => .5;
  let day = startDay(["jeongvely", "mively", "chaevely"], random);
  expect(day.chaevely?.rumpled).toBe(true);
  const made: string[] = [];
  for (let t = 0; t < 90; t++) {
    const task = day.jeongvely!.steps[0];
    const next = advanceDay(day, random);
    for (const owner of ["chaevely", "mively"] as const) {
      if (day[owner]?.rumpled === next[owner]?.rumpled) continue;
      expect(task.motion).toBe("tuck");
      expect(task.bed).toBe(owner);
      expect(day.jeongvely?.left).toBe(1);
      expect(next[owner]?.rumpled).toBe(false);
      made.push(owner);
    }
    day = next;
  }
  expect(made).toEqual(["chaevely", "mively"]);
});

test("jumping leaves a loose quilt for the helper to discover", () => {
  const random = () => .4;
  let day = startDay(["navely", "jeongvely"], random);
  const changes: boolean[] = [];
  for (let t = 0; t < 160; t++) {
    const next = advanceDay(day, random);
    if (next.navely?.rumpled !== day.navely?.rumpled) changes.push(!!next.navely?.rumpled);
    day = next;
  }
  expect(changes.slice(0, 2)).toEqual([true, false]);
});

test("a record starts the trio by day and switching to night ends it immediately", async ({ browser }) => {
  const { page, harness, button } = await openHouse(browser, 14, .2);
  const scene = page.getByRole("combobox", { name: "小屋场景" });
  // The trio waits for the last dancer to round the coffee table.
  await page.clock.runFor(19500);
  for (const name of ["MOVELY", "SAVELY", "MIVELY"]) {
    await expect(button(name)).toHaveAccessibleDescription(/MiSaMo/);
  }
  await scene.selectOption("night");
  await expect(page.getByText(/MiSaMo/)).toHaveCount(0);
  await expect(button("互动彩蛋")).toHaveCount(0);
  await expect(page.locator('button[aria-description="打瞌睡中，点击叫醒"]')).toHaveCount(8);
  await button("MOVELY").click();
  await page.clock.runFor(18000);
  await expect(page.locator('button[aria-description="打瞌睡中，点击叫醒"]')).toHaveCount(7);
  await expect(page.getByText(/MiSaMo/)).toHaveCount(0);
  await harness.context.close();
});

test("a busy or absent dancer and quiet scenes all prevent the trio", () => {
  const random = () => .2;
  for (const reason of ["busy", "absent", "quiet"]) {
    let day = startDay(members.filter(id => id !== "navely" && !(reason === "absent" && id === "mively")), random);
    if (reason === "busy") day.mively!.steps[0].motion = "game";
    if (reason === "busy") day.mively!.left = 80;
    for (let i = 0; i < 40; i++) {
      day = advanceDay(day, random, reason !== "quiet");
      expect(day.movely!.steps[0].story?.name).not.toBe("MiSaMo");
      if (reason === "quiet") expect(day.movely!.steps[0].motion).not.toBe("dance");
    }
  }
});

test("house lamp toggles and the fridge invites a resting resident", async ({browser}) => {
  const { harness, page, button } = await openHouse(browser, 14, 0.5);
  try {
    const lamp = button("开关小屋暖灯");
    await expect(lamp).toHaveAttribute("aria-pressed", "true");
    await lamp.click();
    await expect(lamp).toHaveAttribute("aria-pressed", "false");
    await lamp.click();
    await expect(lamp).toHaveAttribute("aria-pressed", "true");
    await button("打开冰箱找零食").click();
    await expect(page.getByRole("status").filter({hasText: /[A-Z]+ 闻到草莓蛋糕香味/})).toBeVisible();
  } finally {
    await harness.context.close();
  }
});

test("MOVELY walks around the side table on both the daily and fridge routes", () => {
  const random = () => .5;
  const initial = startDay(["movely", "savely"], random);
  const daily = advanceDay(advanceDay(advanceDay(initial, random), random), random);
  const requested = triggerProp(initial, "fridge", random).day;
  for (const day of [daily, requested]) {
    let previous = initial.movely!.steps[0];
    for (const step of day.movely!.steps) {
      for (let i = 0; i <= 100; i++) {
        const x = previous.x + (step.x - previous.x) * i / 100;
        const y = previous.y + (step.y - previous.y) * i / 100;
        expect(x >= 45.5 && x <= 48 && y <= 61.5).toBe(false);
      }
      previous = step;
    }
    expect(day.movely!.steps.map(step => step.motion)).toContain("snack");
  }
});
