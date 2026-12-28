/** Plays the second half of the game with real gestures: what opens once the city is powerful. Exits 1 on failure. */
import { attack } from "../../src/game/commands.ts";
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

// A plot takes one of six buildings; pulled down, it is free again.
{
  const page = await open(browser, "geste", { game: rich(12, 420) });
  const game = () => page.evaluate(() => window.cyclades.game);
  await page.evaluate(() => window.cyclades.select("free-east"));
  await page.click('.uniques button:has-text("Théâtre")');
  await page.click('button:text-is("Construire ici")');
  assert.equal((await game()).plots["free-east"], "theatre");
  assert.equal(await page.textContent(".panel h2"), "Théâtre");
  await page.click('button[aria-label^="Annuler Théâtre"]');
  assert.equal((await game()).plots["free-east"], null);
  await page.context().close();

  const built = rich(12, 420);
  built.plots["free-west"] = "oracle";
  built.levels.oracle = 1;
  const other = await open(browser, "geste", { game: built });
  await other.evaluate(() => window.cyclades.select("free-west"));
  await other.click('button:text-is("Démolir")');
  await other.click('button:text-is("Démolir pour de bon")');
  assert.equal(await other.evaluate(() => window.cyclades.game.plots["free-west"]), null);
  await other.context().close();
  console.log("bâtiments uniques : ok");
}

// A visitor waits in the bay, survives a reload, gets an answer and leaves.
{
  const page = await open(browser, "geste", { game: rich(8, 260, { visitor: "poet", visits: 1 }) });
  const game = () => page.evaluate(() => window.cyclades.game);
  await page.click(".caller");
  await page.click(".audience .later");
  assert.equal((await game()).visitor, "poet", "faire patienter ne répond pas");
  await page.reload();
  await page.waitForFunction(() => window.cyclades !== undefined);
  await page.click(".caller");
  await page.click('.audience button:has-text("L’accueillir au palais")');
  assert.match((await page.textContent(".audience"))!, /douze strophes/);
  await page.click('.audience button:text-is("Continuer")');
  const after = await game();
  assert.equal(after.visitor, null);
  assert.equal(after.renown, 2);
  assert.equal(after.later[0].id, "songs");
  assert.equal(await page.locator(".caller").count(), 0);
  await page.context().close();
  console.log("visiteurs : ok");
}

// The wonder: goods are brought in parts, the work begins with the last ones and ends while the game is closed.
{
  const wealthy = rich(15, 900);
  for (const r of Object.keys(wealthy.stocks) as (keyof GameState["stocks"])[]) wealthy.stocks[r] = 600_000;
  const page = await open(browser, "geste", { game: wealthy });
  const game = () => page.evaluate(() => window.cyclades.game);
  await page.evaluate(() => window.cyclades.select("wonder"));
  await page.click('.wonder button:text-is("Un quart")');
  await page.click('.wonder button[aria-label*="marbre"]');
  assert.ok((await game()).wonder.given.marble! > 140_000);
  await page.click('.wonder button:text-is("Tout")');
  await page.click('.wonder button:text-is("Verser au chantier")');
  assert.ok((await game()).wonder.ends > 0);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("colosse")) return;
    sessionStorage.setItem("colosse", "1");
    const doc = JSON.parse(localStorage.getItem("cyclades.save")!);
    doc.savedAt -= 5 * 3_600_000;
    doc.state.at -= 5 * 3_600_000;
    doc.state.wonder.ends -= 5 * 3_600_000;
    localStorage.setItem("cyclades.save", JSON.stringify(doc));
  });
  await page.reload();
  await page.waitForSelector(".welcome");
  assert.match((await page.textContent(".welcome"))!, /Le Colosse a grandi : le socle/);
  assert.equal((await game()).wonder.stage, 1);
  await page.context().close();
  console.log("merveille : ok");
}

// Another island: the city leaves with its relics, the page is rebuilt, the old one stays on the map.
{
  const old = rich(15, 900, { wonder: { stage: 5, given: {}, ends: 0 }, relics: ["oar"], shown: ["oar"], renown: 3 });
  const page = await open(browser, "geste", { game: old });
  const game = () => page.evaluate(() => window.cyclades.game);
  await page.evaluate(() => window.cyclades.select("wonder"));
  await page.click('.wonder button:text-is("Fonder une nouvelle cité")');
  await page.click('.sites button:has-text("Sérifos")');
  await page.click('.heirs button:has-text("Les marins")');
  await page.click('button:text-is("Préparer le départ")');
  await Promise.all([page.waitForEvent("load"), page.click('button:text-is("Prendre la mer vers Sérifos")')]);
  await page.waitForFunction(() => window.cyclades !== undefined);
  const fresh = await game();
  assert.equal(fresh.site, 2);
  assert.equal(fresh.levels.palace, 1);
  assert.deepEqual(fresh.relics, ["oar"]);
  assert.equal(fresh.lineage[0].heritage, "sailors");
  await page.click('.dock button:has-text("Archipel")');
  await page.evaluate(() => window.cyclades.view.settle());
  await page.click('.island-name:text-is("Andros")');
  assert.match((await page.textContent(".panel"))!, /Tribut par heure/);
  await page.reload();
  await page.waitForFunction(() => window.cyclades !== undefined);
  assert.equal((await game()).site, 2, "la deuxième cité survit au rechargement");
  await page.context().close();
  console.log("nouvelle cité : ok");
}

// A lair, turn by turn: the battle waits, takes orders, survives a reload and brings the booty home.
{
  const base = rich(8, 300, { raidAt: 0, army: { hoplite: 40, archer: 30, rider: 0, trireme: 9 } });
  const sent = attack(base, base.army, Date.now() - 3_600_000);
  const page = await open(browser, "geste", { game: sent, away: 60_000 });
  const game = () => page.evaluate(() => window.cyclades.game);
  const idle = () =>
    page.waitForFunction(() => {
      const ui = window.cyclades.battle?.ui;
      return ui && !ui.busy && (ui.battle.over || ui.battle.side === "us");
    });
  assert.ok((await game()).expedition!.battle, "la bataille attend");
  await page.click(".ashore .act");
  // Two groups change places before landing.
  await page.click(".groups li:nth-child(1) button");
  await page.click(".groups li:nth-child(2) button");
  await page.click('button:text-is("Débarquer")');
  const health = async (side: string) =>
    (await game()).expedition!.battle!.troops.reduce((n, t) => n + (t.side === side ? t.health : 0), 0);
  const before = await health("them");
  // Walk, strike or stand guard until someone has been struck.
  for (let i = 0; i < 40 && (await game()).expedition!.battle && (await health("them")) === before; i++) {
    if (await page.locator(".orders .act.wide").count()) {
      await page.locator(".orders .act.wide").first().click();
      await page.click(".orders .act");
    } else await page.click(".orders .plain");
    await idle();
  }
  assert.ok((await health("them")) < before, "un ordre a porté");
  await page.click('.tools button:text-is("Cité")');
  assert.equal(await page.evaluate(() => window.cyclades.battle), null);
  const kept = (await game()).expedition!.battle;
  await page.reload();
  await page.waitForFunction(() => window.cyclades !== undefined);
  assert.deepEqual((await game()).expedition!.battle, kept, "la bataille reprend où elle en était");
  await page.click(".ashore .act");
  await idle();
  await page.click('.tools button:text-is("Automatique")');
  await page.waitForSelector(".outcome", { timeout: 60_000 });
  await page.click('button:text-is("Rentrer au port")');
  const after = await game();
  assert.equal(after.lair, 2);
  assert.ok(after.expedition!.fought && after.expedition!.loot.gold! > 0);
  await page.context().close();
  console.log("bataille : ok");
}

await finish(browser);
