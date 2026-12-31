import { type Browser, expect, test } from "@playwright/test";
import { azureripple, createAppHarness } from "./app-harness";
import { availableStories, houseLight, members } from "../lib/lovelyHouse";

test("only groups whose members are home can play together", () => {
  expect(availableStories(members)).toHaveLength(4);
  expect(availableStories(members.filter(id => id !== "savely")).map(group => group.name))
    .toEqual(["2WICE", "豆彩"]);
});

async function openHouse(browser: Browser, hour: number) {
  const pets = members.map(slug => ({
    ...azureripple, slug, builtIn: true, id: "system:" + slug, displayName: slug.toUpperCase(),
    spritePath: "/pets/" + slug + ".webp", gridRows: 11, gridColumns: 8,
  }));
  const harness = await createAppHarness(browser, {
    windowSizes: {settings: {width: 1060, height: 720}},
    state: {
      pets, currentPetId: pets[0].id, locale: "zh-CN", localePreference: "zh-CN",
      onboardingComplete: true, petWindowSize: 40, agentMessageVisible: true,
    },
  });
  const page = await harness.openPage("settings");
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
  await expect(button("MOVELY")).toHaveAccessibleDescription("正在睡醒");
  await page.clock.fastForward(2300);
  await expect(button("MOVELY")).toHaveAccessibleDescription("");
  await page.clock.fastForward(31000);
  await expect(sleeping).toHaveCount(8);
  await page.clock.fastForward(3600000);
  await expect(sleeping).toHaveCount(0);
  await harness.context.close();
});

test("the house swaps the active pet, plays a group scene and sends a parade request", async ({browser}) => {
  const { harness, page, button } = await openHouse(browser, 14);
  await expect(button("NAVELY")).toHaveCount(0);
  await button("MOVELY").click();
  for (const label of ["投喂","互动","玩耍","睡觉"]) {
    await button(label).click();
    await expect(button(label)).toHaveAttribute("aria-pressed","true");
  }
  await button("互动彩蛋").click();
  await expect(page.getByText(/MiSaMo/)).toBeVisible();
  await button("让 MOVELY 陪我").click();
  await expect(button("NAVELY")).toBeVisible();
  await expect(button("MOVELY")).toHaveCount(0);
  await button("九人集合").click();
  await expect.poll(() => harness.invocations("plugin:event|emit_to").some(
    call => call.args.event === "parade-request",
  )).toBe(true);
  await harness.context.close();
});
