/** Plays the first minutes with real gestures, closes the page and comes back. Exits 1 on failure. */
import assert from "node:assert/strict";
import type {} from "../../src/main.tsx";
import { finish, launch, open } from "./kit.ts";

const browser = await launch();
const page = await open(browser, "geste");
const game = () => page.evaluate(() => window.cyclades.game);

const at = await page.evaluate(() => {
  const { view } = window.cyclades;
  return view.anchor(view.slot("palace")!);
});
await page.mouse.click(at.x, at.y + 60);
assert.equal(await page.textContent(".panel h2"), "Palais");
await page.mouse.move(500, 300);
await page.mouse.down();
await page.mouse.move(350, 360, { steps: 4 });
await page.mouse.up();
assert.equal(await page.textContent(".panel h2"), "Palais", "un glissement ne change pas la sélection");

await page.click(".panel .main");
assert.equal((await game()).queue[0].kind, "palace");
await page.evaluate(() => window.cyclades.select("warehouse"));
await page.click(".panel .main");
assert.equal((await game()).queue.length, 2);
await page.click('button[aria-label^="Annuler Palais"]');
assert.deepEqual(
  (await game()).queue.map((q) => q.kind),
  ["warehouse"],
);

// The camera must have stopped for the tablet to hold still.
await page.keyboard.press("Escape");
await page.evaluate(() => {
  window.cyclades.view.settle();
  window.cyclades.view.home();
});
await page.click('.plaque:has-text("Scierie")');
assert.equal(await page.textContent(".panel h2"), "Scierie");
await page.click('button:text-is("Max")');
assert.equal((await game()).workers.wood, 14);

// Closed for two hours: the site is finished and the player is told.
await page.addInitScript(() => {
  if (sessionStorage.getItem("parti")) return;
  sessionStorage.setItem("parti", "1");
  const doc = JSON.parse(localStorage.getItem("cyclades.save")!);
  const by = 2 * 3_600_000;
  doc.savedAt -= by;
  doc.state.at -= by;
  // The slow renderer may have let the site finish already: put it back at work.
  doc.state.levels.warehouse = 0;
  doc.state.queue = [{ kind: "warehouse", level: 1, duration: 20_000, paid: {} }];
  doc.state.siteEnds = doc.savedAt + 10_000;
  localStorage.setItem("cyclades.save", JSON.stringify(doc));
});
await page.reload();
await page.waitForSelector(".welcome");
assert.match((await page.textContent(".welcome"))!, /Entrepôt : niveau 1/);
const back = await game();
assert.equal(back.levels.warehouse, 1);
assert.equal(back.workers.wood, 14);
await page.keyboard.press("Escape");
assert.equal(await page.locator(".welcome").count(), 0);

// The first objective is reached: its reward adds up.
await page.click('.goal button:text-is("Récupérer")');
assert.equal((await game()).goals, 1);

// A discovery, then a voyage, on a city that can afford them.
await page.addInitScript(() => {
  if (sessionStorage.getItem("riche")) return;
  sessionStorage.setItem("riche", "1");
  const doc = JSON.parse(localStorage.getItem("cyclades.save")!);
  Object.assign(doc.state.levels, { harbor: 1, academy: 1 });
  Object.assign(doc.state.stocks, { science: 60, wine: 100 });
  localStorage.setItem("cyclades.save", JSON.stringify(doc));
});
await page.reload();
await page.waitForFunction(() => window.cyclades?.game.levels.harbor === 1);
await page.click('.dock button:has-text("Recherche")');
await page.click(".branches section:first-child .act");
assert.equal((await game()).research.economy, 1);
await page.click('.dock button:has-text("Archipel")');
await page.click('.island-name:text-is("Naxos")');
assert.match((await page.textContent(".panel"))!, /Trop loin pour ton port/);
// Closing the panel brings the whole archipelago back.
await page.keyboard.press("Escape");
assert.equal(await page.locator(".panel").count(), 0);
await page.evaluate(() => window.cyclades.view.settle());
await page.click('.island-name:text-is("Syros")');
await page.click('.panel button:text-is("Envoyer un navire")');
const [voyage] = (await game()).voyages;
assert.equal(voyage.island, "syros");
assert.ok(voyage.amount > 0);
await page.waitForSelector('.fleet:has-text("Syros")');
await page.click('.dock button:has-text("Cité")');

// A colony, soldiers, then the pirates' lair, on a stronger city.
await page.addInitScript(() => {
  if (sessionStorage.getItem("fort")) return;
  sessionStorage.setItem("fort", "1");
  const doc = JSON.parse(localStorage.getItem("cyclades.save")!);
  const { state } = doc;
  Object.assign(state, { population: 110, workers: { wood: 0, wine: 0, science: 0 }, voyages: [] });
  Object.assign(state.levels, { palace: 5, warehouse: 5, barracks: 3, shipyard: 2 });
  Object.assign(state.stocks, { wood: 3000, wine: 1000, gold: 1500, sulphur: 200 });
  state.trips.syros = 3;
  Object.assign(state.army, { hoplite: 10, trireme: 2 });
  localStorage.setItem("cyclades.save", JSON.stringify(doc));
});
await page.reload();
await page.waitForFunction(() => window.cyclades?.game.levels.barracks === 3);
// Palace 5 opens the second age, announced once.
await page.click(".age .main");
assert.equal((await game()).age, 2);
await page.click('.dock button:has-text("Archipel")');
await page.evaluate(() => window.cyclades.view.settle());
await page.click('.island-name:text-is("Syros")');
await page.click('.colony button:text-is("Fonder une colonie")');
assert.ok((await game()).colonies.syros.ends > 0);
assert.ok((await game()).raidAt > 0, "un ordre attire les pirates");
await page.click(".threat");
await page.click('.unit[aria-label="Hoplites"] .act');
assert.equal((await game()).training[0].unit, "hoplite");
await page.click('button:text-is("Attaquer le repaire")');
assert.equal((await game()).expedition?.army.trireme, 2);
await page.click('.island-name:text-is("Repaire")');
assert.match((await page.textContent(".army"))!, /Arrivée au repaire 1/);
await page.keyboard.press("Escape");

await page.click('button[aria-label="Menu"]');
await page.click("text=Nouvelle partie");
await page.click("text=Effacer et recommencer");
assert.equal((await game()).levels.warehouse, 0);
console.log("interactions : ok");
await finish(browser);
