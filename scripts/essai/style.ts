/**
 * Screenshots of the game. `node scripts/essai/style.ts [scene…]`, every scene by default; the software renderer
 * is slow, so run a few scenes per process, in parallel.
 */
import type {} from "../../src/main.tsx";
import { build, sail } from "../../src/game/commands.ts";
import type { Screen } from "../../src/ui/app.tsx";
import { newGame, type GameState } from "../../src/game/state.ts";
import { cityAt, finish, launch, open, shot } from "./kit.ts";

interface Scene {
  game?: () => GameState;
  light?: string;
  away?: number;
  camera?: [x: number, y: number, z: number, distance: number, polar?: number, azimuth?: number];
  select?: string;
  screen?: Screen;
  /** Clicked once everything is in place. */
  click?: string;
  mobile?: boolean;
  small?: boolean;
  /** Shoot as soon as this shows up. */
  until?: string;
}

const HOUR = 3_600_000;
const working = (): GameState => {
  const now = Date.now();
  return build(build(cityAt(4, 110), "palace", now), "warehouse", now);
};
const trading = (): GameState => {
  const now = Date.now();
  const sent = sail(sail(cityAt(4, 110), "naxos", "wine", 300, now - 180_000), "syros", "wine", 80, now - 60_000);
  return sent;
};
const absent = (): GameState => {
  const then = Date.now() - 9 * HOUR;
  return build(cityAt(4, 90, { at: then }), "palace", then);
};

const SCENES: Record<string, Scene> = {
  debut: { game: () => newGame(Date.now()) },
  "debut-entrepot": { game: () => newGame(Date.now()), select: "warehouse" },
  "bourg-chantier": { game: working, select: "winepress" },
  "fin-chantier": {
    game: () => {
      const s = working();
      return { ...s, siteEnds: Date.now() + 9000 };
    },
    camera: [1, 3, -11, 46, 1, 0.1],
    until: ".news p",
    small: true,
  },
  "plan-chantier": { game: working, camera: [1, 3, -11, 36, 1.05, 0.2] },
  "cite-midi": { game: () => cityAt(11, 420), light: "midi" },
  "cite-nuit": { game: () => cityAt(11, 420), light: "nuit" },
  "plan-temple": { game: () => cityAt(11, 420), camera: [-11, 11, -24, 42, 1.12, -0.35] },
  retour: { game: absent, away: 9 * HOUR },
  archipel: { game: trading, screen: "archipelago" },
  "archipel-echange": { game: () => cityAt(4, 110), screen: "archipelago", click: ".island-name:text-is('Naxos')" },
  "archipel-nuit": { game: trading, screen: "archipelago", light: "nuit" },
  recherche: { game: working, screen: "research" },
  "mobile-archipel": { game: trading, screen: "archipelago", mobile: true, click: ".island-name:text-is('Délos')" },
  "mobile-recherche": { game: working, screen: "research", mobile: true },
  "mobile-debut": { game: () => newGame(Date.now()), mobile: true },
  "mobile-pressoir": { game: working, mobile: true, select: "winepress" },
};

const names = process.argv.slice(2);
const browser = await launch();
for (const name of names.length ? names : Object.keys(SCENES)) {
  const { mobile, small, game, camera, select, screen, click, until, ...opts } = SCENES[name];
  const page = await open(browser, mobile ? "mobile" : small ? "geste" : "bureau", { ...opts, game: game?.() });
  await page.evaluate(
    ({ camera, select, screen }) => {
      if (camera) window.cyclades.view.look(...camera);
      if (screen) window.cyclades.go(screen);
      if (select) window.cyclades.select(select);
      window.cyclades.view.settle();
    },
    { camera, select, screen },
  );
  if (click) await page.click(click);
  if (until) await page.waitForSelector(until);
  await shot(page, name, until ? 900 : 3000);
  await page.context().close();
}
await finish(browser);
