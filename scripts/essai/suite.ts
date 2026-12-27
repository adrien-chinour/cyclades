/** Plays the second half of the game with real gestures: what opens once the city is powerful. Exits 1 on failure. */
import assert from "node:assert/strict";
import type {} from "../../src/main.tsx";
import type { GameState } from "../../src/game/state.ts";
import { cityAt, finish, launch, open } from "./kit.ts";

const browser = await launch();
const rich = (level: number, population: number, extra: Partial<GameState> = {}): GameState => {
  const s = cityAt(level, population);
  for (const r of Object.keys(s.stocks) as (keyof GameState["stocks"])[]) s.stocks[r] = 30_000;
  return { ...s, ...extra };
};

// An odyssey: leave, reach a stop, go on, come home with the goods, then show a relic.
{
  const page = await open(browser, "geste", { game: rich(10, 380, { relics: ["amber"] }) });
  const game = () => page.evaluate(() => window.cyclades.game);
  /** Lets the current leg end now. */
  const arrive = async (key: string) => {
    await page.addInitScript((key) => {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
      const doc = JSON.parse(localStorage.getItem("cyclades.save")!);
      doc.state.odyssey.arrives = doc.state.at + 1;
      localStorage.setItem("cyclades.save", JSON.stringify(doc));
    }, key);
    await page.reload();
    await page.waitForFunction(() => window.cyclades !== undefined);
    await page.click('.dock button:has-text("Archipel")');
    await page.evaluate(() => window.cyclades.view.settle());
    await page.click('.fleet button:has-text("rume"), .fleet button:has-text("attend tes ordres")');
  };
  await page.click('.dock button:has-text("Archipel")');
  await page.evaluate(() => window.cyclades.view.settle());
  await page.click('.island-name:text-is("La brume")');
  await page.click('.panel button:text-is("Entrer dans la brume")');
  assert.equal((await game()).odyssey?.phase, "out");
  await arrive("escale 1");
  assert.equal((await game()).odyssey?.phase, "stop");
  await page.click('.headings button:has-text("Longer les côtes")');
  assert.equal((await game()).odyssey?.phase, "out");
  await arrive("escale 2");
  await page.click('.headings button:has-text("Rentrer avec le butin")');
  assert.equal((await game()).odyssey?.phase, "home");
  await page.click('.relics button:has-text("Miel d’ambre")');
  assert.deepEqual((await game()).shown, ["amber"]);
  await page.context().close();
  console.log("odyssée : ok");
}

// A new age is announced once, then the temple offers a god.
{
  const page = await open(browser, "geste", { game: rich(5, 110, { age: 1 }) });
  const game = () => page.evaluate(() => window.cyclades.game);
  assert.match((await page.textContent(".age"))!, /Âge de la Cité/);
  await page.click('.age button:text-is("Continuer")');
  assert.equal(await page.locator(".age").count(), 0);
  await page.evaluate(() => window.cyclades.select("acropolis"));
  await page.click('.patron button:has-text("Athéna")');
  await page.click('button:text-is("Honorer Athéna")');
  assert.equal((await game()).god, "athena");
  assert.match((await page.textContent(".patron"))!, /Tu pourras en changer à l’Âge de la Puissance/);
  await page.reload();
  await page.waitForFunction(() => window.cyclades !== undefined);
  assert.equal((await game()).god, "athena", "le dieu survit au rechargement");
  await page.context().close();
  console.log("âges et dieux : ok");
}

await finish(browser);
