/** Two browsers share a city through the save server (`vp build`, then `node server/main.ts`). Exits 1 on failure. */
import assert from "node:assert/strict";
import type {} from "../../src/main.tsx";
import { finish, launch, open, shot } from "./kit.ts";

const browser = await launch();
const a = await open(browser, "geste");
const queue = (page: typeof a) => page.evaluate(() => window.cyclades.game.queue.map((q) => q.kind));
const openBackup = async (page: typeof a) => {
  await page.click('button[aria-label="Menu"]');
  await page.click('.menu button:text-is("Sauvegarde")');
};

await a.evaluate(() => window.cyclades.select("palace"));
await a.click(".panel .main");
await openBackup(a);
await a.waitForSelector(".backup .code.small");
await a.click('button:text-is("Obtenir un code")');
const code = (await a.textContent(".backup .code:not(.small)"))!;
assert.match(code, /^[0-9A-Z]{4}-[0-9A-Z]{4}$/);
await shot(a, "sauvegarde", 500);

const b = await open(browser, "geste");
await openBackup(b);
await b.fill('.backup input[aria-label="Code"]', "ZZZZ-ZZZZ");
await b.click('button:text-is("Reprendre")');
await b.waitForSelector('.backup .warn:has-text("Code inconnu")');
await b.fill('.backup input[aria-label="Code"]', code.toLowerCase());
await b.click('button:text-is("Reprendre")');
await b.waitForSelector(".backup", { state: "detached" });
assert.deepEqual(await queue(b), ["palace"]);

// Played on b, closed at once: a reload of a shows it.
await b.evaluate(() => window.cyclades.select("warehouse"));
await b.click(".panel .main");
// A real departure: `page.close()` would kill the page without telling it.
await b.goto(new URL("api/health", b.url()).href);
await a.waitForTimeout(500);
await a.reload();
await a.waitForFunction(() => window.cyclades?.game.queue.length === 2, null, { timeout: 8000 });
assert.deepEqual(await queue(a), ["palace", "warehouse"]);
assert.equal(await a.locator(".choices").count(), 0);
console.log("sauvegarde : ok");
// The wrong code answers 404, on purpose.
await finish(browser, /status of 404/);
