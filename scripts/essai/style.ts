/**
 * Screenshots of the game. `node scripts/essai/style.ts [scene…]`, every scene by default; the software renderer
 * is slow, so run a few scenes per process, in parallel.
 */
import type {} from "../../src/main.tsx";
import { build } from "../../src/game/commands.ts";
import { newGame, type GameState } from "../../src/game/state.ts";
import { cityAt, finish, launch, open, shot } from "./kit.ts";

interface Scene {
  game?: () => GameState;
  light?: string;
  away?: number;
  camera?: [x: number, y: number, z: number, distance: number, polar?: number, azimuth?: number];
  select?: string;
  mobile?: boolean;
}

const HOUR = 3_600_000;
const working = (): GameState => {
  const now = Date.now();
  return build(build(cityAt(4, 110), "palace", now), "warehouse", now);
};
const absent = (): GameState => {
  const then = Date.now() - 9 * HOUR;
  return build(cityAt(4, 90, { at: then }), "palace", then);
};

const SCENES: Record<string, Scene> = {
  debut: { game: () => newGame(Date.now()) },
  "debut-entrepot": { game: () => newGame(Date.now()), select: "warehouse" },
  "bourg-chantier": { game: working, select: "winepress" },
  "plan-chantier": { game: working, camera: [1, 3, -11, 36, 1.05, 0.2] },
  "cite-midi": { game: () => cityAt(11, 420), light: "midi" },
  "cite-nuit": { game: () => cityAt(11, 420), light: "nuit" },
  "plan-temple": { game: () => cityAt(11, 420), camera: [-11, 11, -24, 42, 1.12, -0.35] },
  retour: { game: absent, away: 9 * HOUR },
  "mobile-debut": { game: () => newGame(Date.now()), mobile: true },
  "mobile-pressoir": { game: working, mobile: true, select: "winepress" },
};

const names = process.argv.slice(2);
const browser = await launch();
for (const name of names.length ? names : Object.keys(SCENES)) {
  const { mobile, game, camera, select, ...opts } = SCENES[name];
  const page = await open(browser, mobile ? "mobile" : "bureau", { ...opts, game: game?.() });
  await page.evaluate(
    ({ camera, select }) => {
      if (camera) window.cyclades.view.look(...camera);
      if (select) window.cyclades.select(select);
      window.cyclades.view.settle();
    },
    { camera, select },
  );
  await shot(page, name, 3000);
  await page.context().close();
}
await finish(browser);
