import { expect, test } from "@playwright/test";
import { createAppHarness } from "./app-harness";
import { cursorFits, trip } from "../lib/exploration";
import type { Sample, Start } from "../lib/exploration";

const sample: Sample = {cursor:[720,400], edge:[42,300,200], pressed:false, area:[-1920,0,1920,1040],scale:1};
const start: Start = {sample, idle:57600, delay:60000, mode:"cursor"};
const begin = () => trip(start, [160,750], 100);

test("approaches, hugs, sleeps and releases after a gentle movement", () => {
  const next = begin();
  expect(next(sample,0)?.motion).toBe("run");
  expect(next(sample,2200)?.motion).toBe("reach");
  expect(next(sample,2400)?.motion).toBe("hug");
  expect(next(sample,32400)?.motion).toBe("sleep");
  const moved: Sample = {...sample,cursor:[725,400]};
  expect(next(moved,32450)?.motion).toBe("hug");
  expect(next(moved,32800)?.motion).toBe("release");
  expect(next(moved,34400)).toBeNull();
});

test("approach starts at cruising speed and slows only near the cursor", () => {
  for (const delay of [15000,60000,120000]) {
    const next = trip({...start,delay,idle:delay-2400}, [160,750], 100);
    const x = [0,600,1200,1800,2400].map(t => next(sample,t)!.at[0]);
    expect(x[0]).toBe(160);
    expect(x[1] - x[0]).toBeCloseTo(x[2] - x[1]);
    expect(x[2]).toBeGreaterThan(440);
    expect(x[4] - x[3]).toBeLessThan(x[1] - x[0]);
    expect(x[4]).toBe(720);
  }
});

test("fast escape surprises the pet, clicks and movement during approach abort", () => {
  const fast = begin();
  fast(sample,2500);
  expect(fast({...sample,cursor:[940,400]},2550)?.motion).toBe("startle");
  expect(begin()({...sample,pressed:true},3000)?.motion).toBe("look");
  expect(begin()({...sample,cursor:[725,400]},250)?.motion).toBe("look");
  expect(cursorFits({...sample,cursor:[-25,50]},100)).toBe(false);
  expect(begin()({...sample,scale:2},100)).toBeNull();
});

test("perch tracks the same window, falls on loss and returns to the original spot", () => {
  const next = trip({...start,mode:"edge",idle:0}, [160,750], 100);
  expect(next(sample,200)?.motion).toBe("look");
  expect(next(sample,900)?.motion).toBe("jump");
  expect(next(sample,1450)?.motion).toBe("duck");
  expect(next(sample,1600)?.motion).toBe("peek");
  expect(next({...sample,pressed:true,edge:[42,540,260]},1700)?.at).toEqual([540,260]);
  expect(next({...sample,edge:null},1800)?.motion).toBe("fall");
  expect(next(sample,2450)?.motion).toBe("land");
  expect(next(sample,4000)).toBeNull();
});

test("a peeking pet can approach a resting pointer", () => {
  const next = trip({...start,mode:"edge",idle:35000}, [160,750], 100);
  expect(next(sample,5000)?.motion).toBe("peek");
  expect(next(sample,11000)?.motion).toBe("peek");
  expect(next(sample,22600)?.motion).toBe("run");
  expect(next(sample,25000)?.motion).toBe("hug");
});

test("Windows exploration options persist independently", async ({browser}) => {
  const harness = await createAppHarness(browser, {userAgent:"Mozilla/5.0 (Windows NT 10.0; Win64; x64)"});
  const page = await harness.openPage("settings");
  await page.getByRole("tab",{name:"General"}).click();
  const windowRest = page.getByRole("switch",{name:"Window perch"});
  const hugs = page.getByRole("switch",{name:"Cursor hugs"});
  await expect(windowRest).toBeChecked();
  await expect(hugs).toBeChecked();
  await page.getByRole("radio",{name:"30 s",exact:true}).click();
  await expect(page.getByRole("radio",{name:"30 s",exact:true})).toBeChecked();
  await windowRest.click();
  await expect(windowRest).not.toBeChecked();
  await expect(hugs).toBeChecked();
  await hugs.click();
  await expect(hugs).not.toBeChecked();
  expect(harness.invocations("set_pet_interactions").at(-1)?.args.prefs).toMatchObject({
    exploration:{windowRest:false,cursorHug:false,idleSeconds:30,restSeconds:90},
  });
  await harness.context.close();
});

test("a ready overlay suppresses pet hit targets and yields to the parade", async ({browser}) => {
  const harness = await createAppHarness(browser, {
    userAgent:"Mozilla/5.0 (Windows NT 10.0; Win64; x64)", reducedMotion:"no-preference",
    commandResults:{sample_desktop:sample, open_exploration:null, close_exploration:null, prepare_pet_parade:null},
  });
  const page = await harness.openPage("pet");
  await expect.poll(() => harness.listenerCount(page, "explore-ready"),{timeout:10000}).toBe(1);
  await page.clock.install();
  await page.clock.fastForward(19000);
  await expect.poll(() => harness.invocations("open_exploration").length).toBe(1);
  const send = (event: string) => page.evaluate(name => window.__azurerippleTestEmit(name, null), event);
  await send("explore-ready");
  await send("explore-visible");
  await expect.poll(() => harness.invocations("set_pet_hit_rects").at(-1)?.args.rects).toEqual([]);
  await send("parade-request");
  await send("parade-ready");
  await expect.poll(() => harness.invocations("close_exploration").length).toBe(1);
  await send("parade-ended");
  await expect.poll(() => harness.invocations("set_pet_hit_rects").at(-1)?.args.rects).not.toEqual([]);
  await harness.context.close();
});
