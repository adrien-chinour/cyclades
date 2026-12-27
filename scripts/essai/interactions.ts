/** Smoke test of the real gestures: click a building, change its tier, drag, close. Exits 1 on failure. */
import assert from "node:assert/strict";
import type {} from "../../src/main.tsx";
import { finish, launch, open } from "./kit.ts";

const browser = await launch();
const page = await open(browser, "bureau");
const at = await page.evaluate(() => {
  const { view } = window.cyclades;
  return view.anchor(view.slot("palace")!);
});
await page.mouse.click(at.x, at.y + 70);
assert.equal(await page.textContent(".panel h2"), "Palais");
await page.click('.panel button:text-is("III")');
assert.equal(await page.getAttribute('.panel button:text-is("III")', "aria-pressed"), "true");
await page.mouse.move(700, 300);
await page.mouse.down();
await page.mouse.move(500, 360, { steps: 4 });
await page.mouse.up();
assert.equal(await page.textContent(".panel h2"), "Palais", "un glissement ne change pas la sélection");
await page.keyboard.press("Escape");
assert.equal(await page.locator(".panel").count(), 0);
console.log("interactions : ok");
await finish(browser);
