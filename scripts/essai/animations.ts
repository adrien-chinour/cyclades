/** The city lives whatever the device asks, and stops only when the player says so. Exits 1 on failure. */
import assert from "node:assert/strict";
import type {} from "../../src/main.tsx";
import { cityAt, finish, launch, open } from "./kit.ts";

const browser = await launch();
const page = await open(browser, "geste", { game: cityAt(4, 110), reduced: true });
await page.waitForTimeout(1500);
const world = { x: 320, y: 150, width: 560, height: 330 };
const look = () => page.screenshot({ clip: world });
const moves = async (): Promise<boolean> => {
  const before = await look();
  await page.waitForTimeout(700);
  return !before.equals(await look());
};

assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), "soft");
assert.ok(await moves(), "la cité vit même quand l’appareil réduit les animations");

const choose = async (value: string) => {
  await page.click('button[aria-label="Menu"]');
  await page.selectOption('.menu label:has-text("Animations") select', value);
  await page.click('button[aria-label="Menu"]');
  await page.waitForTimeout(400);
};
await choose("none");
assert.ok(!(await moves()), "« Aucune » arrête tout");
await choose("full");
assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), "full");
assert.ok(await moves());
await page.reload();
await page.waitForFunction(() => window.cyclades !== undefined);
assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), "full", "le choix est gardé");

const fps = await page.evaluate(
  () =>
    new Promise<number>((done) => {
      let n = 0;
      const from = performance.now();
      const count = (): void => {
        n++;
        const spent = performance.now() - from;
        if (spent < 2000) requestAnimationFrame(count);
        else done((n * 1000) / spent);
      };
      requestAnimationFrame(count);
    }),
);
console.log(`animations : ok, ${Math.round(fps)} images par seconde`);
await finish(browser);
