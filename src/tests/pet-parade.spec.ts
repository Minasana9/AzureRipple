import { test, expect } from "@playwright/test";
import { azureripple, createAppHarness } from "./app-harness";
import { PET_ACTION_CONFIGS } from "../lib/petActionConfigs";
import { paradeTeam, paradePose, approach, salute, interval, crossing } from "../lib/petParade";

test("selected member leads eight distinct followers and leaves before the last", () => {
  const pets = Object.keys(PET_ACTION_CONFIGS).map(slug => ({ ...azureripple, slug, id: slug, builtIn: true }));
  const team = paradeTeam(pets, pets[5]);
  expect(team[0]).toBe(pets[5]);
  expect(new Set(team.map(p => p.id)).size).toBe(9);
  const start = approach + salute;
  const pose = (time: number, i: number) => paradePose(time, i, 1920, 1040, 140, [300, 200]);
  expect(pose(approach, 0)).toBeTruthy();
  expect(pose(start + interval - 1, 1)).toBeNull();
  expect(pose(start + interval, 1)).toBeTruthy();
  expect(pose(start + crossing, 0)).toBeNull();
  expect(pose(start + crossing, 8)).toBeTruthy();
  expect(pose(start + crossing + interval * 8, 8)).toBeNull();
});

test("one parade at a time and no persistent pet change", async ({ browser }) => {
  const harness = await createAppHarness(browser);
  const page = await harness.openPage("pet");
  await expect.poll(() => harness.listenerCount(page, "parade-request")).toBe(1);
  const send = (event: string) => page.evaluate(name => window.__azurerippleTestEmit(name, null), event);
  await send("parade-request");
  await send("parade-ready");
  await send("parade-request");
  await send("parade-ended");
  await expect.poll(() => harness.invocations("close_pet_parade").length).toBe(1);
  expect(harness.invocations("prepare_pet_parade")).toHaveLength(1);
  expect(harness.invocations("select_pet")).toHaveLength(0);
  await harness.context.close();
});

test("general preferences let users start a parade and turn off the timer", async ({ browser }) => {
  const harness = await createAppHarness(browser);
  const page = await harness.openPage("settings");
  await page.getByRole("tab", { name: "General" }).click();
  const toggle = page.getByRole("switch", { name: "Nine-pet parade" });
  await expect(toggle).toBeChecked();
  await page.getByRole("button", { name: "Run now" }).click();
  await expect.poll(() => harness.invocations("plugin:event|emit_to").some(
    call => call.args.event === "parade-request",
  )).toBe(true);
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await harness.context.close();
});

test("the five-minute timer starts the parade after the pet is ready", async ({ browser }) => {
  const harness = await createAppHarness(browser, { reducedMotion: "no-preference" });
  await harness.context.addInitScript(() => {
    const original = window.setInterval.bind(window);
    window.setInterval = (handler, delay, ...args) =>
      original(handler, delay === 300_000 ? 1500 : delay, ...args);
  });
  const page = await harness.openPage("pet");
  await expect.poll(() => harness.listenerCount(page, "parade-request")).toBe(1);
  await expect.poll(() => harness.invocations("prepare_pet_parade").length, {timeout: 12000}).toBe(1);
  await harness.context.close();
});
