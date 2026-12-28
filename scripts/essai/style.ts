/**
 * Screenshots of the game. `node scripts/essai/style.ts [scene…]`, every scene by default; the software renderer
 * is slow, so run a few scenes per process, in parallel.
 */
import type {} from "../../src/main.tsx";
import { advance } from "../../src/game/advance.ts";
import { attack, build, sail } from "../../src/game/commands.ts";
import type { UniqueKind } from "../../src/data/city.ts";
import type { VisitId } from "../../src/data/visitors.ts";
import { STAGES } from "../../src/data/wonder.ts";
import type { Screen } from "../../src/ui/app.tsx";
import { newGame, type GameState } from "../../src/game/state.ts";
import { cityAt, finish, launch, open, shot } from "./kit.ts";

interface Scene {
  game?: () => GameState;
  light?: string;
  /** Interface colours, dark by default. */
  scheme?: "light" | "dark";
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
/** Colonies, an army in training, pirates on their way and a few battles behind. */
const war = (extra: Partial<GameState> = {}): GameState => {
  const now = Date.now();
  const s = cityAt(8, 260);
  s.goals = 20;
  s.stocks = { ...s.stocks, wood: 9000, wine: 4000, gold: 6000, sulphur: 900 };
  s.colonies.syros = { level: 3, ends: now + 400_000 };
  s.colonies.naxos = { level: 2, ends: 0 };
  s.colonies.delos = { level: 1, ends: 0 };
  s.trips = { ...s.trips, syros: 9, naxos: 7, delos: 3, milos: 3 };
  s.workers = { wood: 70, wine: 60, science: 20 };
  return {
    ...s,
    army: { hoplite: 24, archer: 18, rider: 12, trireme: 7 },
    training: [{ unit: "trireme", count: 2, starts: now - 100_000, ends: now + 200_000 }],
    raidAt: now + 2.2 * HOUR,
    raidLevel: 4,
    lair: 4,
    battles: 2,
    reports: [
      {
        at: now - 3 * HOUR,
        kind: "raid",
        level: 3,
        won: false,
        ours: 48,
        theirs: 57,
        lost: { hoplite: 4, archer: 1, rider: 0, trireme: 1 },
        goods: { wood: 812, wine: 240, gold: 310 },
      },
      {
        at: now - 9 * HOUR,
        kind: "lair",
        level: 3,
        won: true,
        ours: 122,
        theirs: 68,
        lost: { hoplite: 1, archer: 0, rider: 0, trireme: 0 },
        goods: { gold: 338, marble: 63, crystal: 32 },
      },
    ],
    ...extra,
  };
};
/** The army has just reached the lair: the battle waits. */
const ashore = (): GameState => {
  const sent = attack(war({ raidAt: 0 }), { hoplite: 24, archer: 18, rider: 12, trireme: 7 }, Date.now() - 600_000);
  return advance(sent, sent.expedition!.strikes);
};
/** Late game: a ship waits at its third stop, three relics on the square. */
const misty = (extra: Partial<GameState> = {}): GameState => {
  const now = Date.now();
  return {
    ...cityAt(11, 420),
    goals: 24,
    relics: ["amber", "helmet", "astrolabe", "trident", "cup"],
    shown: ["amber", "helmet", "trident"],
    odysseys: 6,
    odyssey: {
      phase: "stop",
      heading: "wild",
      stops: 3,
      hold: 3000,
      leaves: now - 3_000_000,
      arrives: now - 60_000,
      loot: { marble: 520, crystal: 340, gold: 1260 },
      relics: ["scales"],
      last: { place: 7, storm: false, found: { gold: 1260, wine: 480 }, lost: {}, relic: "scales" },
    },
    ...extra,
  };
};
/** A late city with its three unique buildings: east, west, hill. */
const unique = (east: UniqueKind, west: UniqueKind, hill: UniqueKind, level: number): GameState => {
  const s = cityAt(15, 700);
  s.plots = { "free-east": east, "free-west": west, "free-hill": hill };
  for (const kind of [east, west, hill]) s.levels[kind] = level;
  return s;
};
const visited = (visitor: VisitId): GameState => {
  const s = { ...cityAt(8, 260, { goals: 20 }), visitor, visits: 3, renown: 4 };
  s.stocks = { ...s.stocks, wood: 9000, wine: 4000, gold: 6000, marble: 900, crystal: 400, sulphur: 300 };
  return s;
};
/** The colossus after `stage` stages, half of the goods brought for the next one, or the next one under way. */
const raised = (stage: number, work = false): GameState => {
  const s = cityAt(15, 900, { goals: 32 });
  const given = Object.fromEntries(
    Object.entries(STAGES[stage]?.cost ?? {}).map(([r, n], i) => [r, i ? n * 0.4 : n]),
  ) as GameState["stocks"];
  for (const r of ["marble", "crystal", "sulphur"] as const) s.stocks[r] = 90_000;
  s.wonder = work ? { stage, given: {}, ends: Date.now() + 5 * HOUR } : { stage, given, ends: 0 };
  return s;
};
const HIGH: Scene["camera"] = [0, 4, -16, 128, 0.98, 0.25];
/** A later city on another island, with the ones before. */
const heir = (site: number): GameState => ({
  ...cityAt(7, 230, { goals: 21 }),
  site,
  lineage: [
    { site: 0, population: 1012, heritage: "sailors" },
    { site: site === 1 ? 2 : 1, population: 1140, heritage: "sages" },
  ],
});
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
  devant: { game: ashore },
  bataille: { game: ashore, click: ".ashore .act" },
  "mobile-bataille": { game: ashore, click: ".ashore .act", mobile: true },
  armee: { game: war, screen: "army" },
  "ville-pirates": { game: war, select: "barracks" },
  colonies: {
    game: () => attack(war(), { hoplite: 20, archer: 12, rider: 0, trireme: 4 }, Date.now() - 90_000),
    screen: "archipelago",
    click: ".island-name:text-is('Naxos · 2')",
  },
  "carte-guerre": {
    game: () => attack(war(), { hoplite: 20, archer: 12, rider: 0, trireme: 4 }, Date.now() - 90_000),
    screen: "archipelago",
  },
  "mobile-carte": { game: war, screen: "archipelago", mobile: true },
  "colonies-nouvelle": { game: war, screen: "archipelago", click: ".island-name:text-is('Milos')" },
  "retour-raid": {
    game: () => war({ at: Date.now() - 5 * HOUR, raidAt: Date.now() - 2 * HOUR, reports: [] }),
    away: 5 * HOUR,
  },
  "mobile-armee": { game: war, screen: "army", mobile: true },
  "mobile-pirates": { game: war, mobile: true },
  "mobile-colonie": { game: war, screen: "archipelago", mobile: true, click: ".island-name:text-is('Naxos · 2')" },
  brume: { game: misty, screen: "archipelago", click: ".island-name:text-is('La brume')" },
  "brume-depart": {
    game: () => misty({ odyssey: null }),
    screen: "archipelago",
    click: ".island-name:text-is('La brume')",
  },
  "agora-reliques": { game: misty, camera: [0, 1, 2, 30, 1.02, 0] },
  "mobile-brume": { game: misty, screen: "archipelago", mobile: true, click: ".island-name:text-is('La brume')" },
  terrain: { game: () => cityAt(11, 420), select: "free-east" },
  uniques: { game: () => unique("lighthouse", "gardens", "theatre", 5), camera: [2, 2, -7, 92, 0.95, 0] },
  "plan-est": { game: () => unique("theatre", "lighthouse", "gardens", 5), camera: [25, 2, -1, 36, 1, 0] },
  "plan-ouest": { game: () => unique("theatre", "oracle", "gardens", 5), camera: [-24, 2, 1, 36, 1, 0] },
  "plan-colline": { game: () => unique("theatre", "oracle", "gardens", 5), camera: [10, 8, -22, 36, 1, 0] },
  "plan-est-2": { game: () => unique("arsenal", "lighthouse", "oracle", 3), camera: [25, 2, -1, 36, 1, 0] },
  "plan-ouest-2": { game: () => unique("arsenal", "exchange", "oracle", 5), camera: [-24, 2, 1, 36, 1, 0] },
  "mobile-terrain": { game: () => cityAt(11, 420), select: "free-east", mobile: true },
  "unique-fiche": { game: () => unique("theatre", "lighthouse", "gardens", 3), select: "free-east" },
  paros: { game: () => heir(1), camera: HIGH },
  serifos: { game: () => heir(2), camera: HIGH },
  amorgos: { game: () => heir(3), camera: HIGH },
  "serifos-cite": { game: () => heir(2) },
  fonder: { game: () => raised(5), select: "wonder", click: ".wonder .act" },
  "mobile-fonder": { game: () => raised(5), select: "wonder", click: ".wonder .act", mobile: true },
  lignee: { game: () => heir(2), select: "palace" },
  "carte-lignee": { game: () => heir(3), screen: "archipelago" },
  "carte-ainee": { game: () => heir(3), screen: "archipelago", click: '.island-name:text-is("Andros")' },
  colosse: { game: () => raised(5) },
  "colosse-0": { game: () => raised(0), camera: [18.5, 4, 18, 40, 1.15, 0.1] },
  "colosse-2": { game: () => raised(2, true), camera: [18.5, 5, 18, 40, 1.15, 0.1] },
  "colosse-3": { game: () => raised(3), camera: [18.5, 5, 18, 40, 1.15, 0.1] },
  "colosse-5": { game: () => raised(5), camera: [18.5, 6, 18, 42, 1.2, 0.1] },
  "colosse-nuit": { game: () => raised(5), light: "nuit", camera: [16, 5, 14, 62, 1.15, -0.25] },
  "colosse-fiche": { game: () => raised(2), select: "wonder" },
  "mobile-colosse": { game: () => raised(1), select: "wonder", mobile: true },
  visiteur: { game: () => visited("envoy") },
  "visiteur-loin": { game: () => visited("envoy"), camera: [-7, 1, 16, 42, 1.15, 0.1] },
  audience: { game: () => visited("general"), click: ".caller" },
  "audience-suite": { game: () => visited("treasure"), click: ".caller" },
  "mobile-visiteur": { game: () => visited("castaways"), mobile: true },
  "mobile-audience": { game: () => visited("castaways"), click: ".caller", mobile: true },
  "nouvel-age": { game: () => cityAt(10, 380, { age: 2 }) },
  dieux: { game: () => cityAt(6, 170), select: "acropolis", camera: [-9, 10, -22, 40, 1.05, 0.1] },
  "dieu-choisi": {
    game: () => cityAt(10, 380, { god: "poseidon", godAge: 3 }),
    select: "acropolis",
    camera: [-9, 11, -23, 34, 1.08, 0.1],
  },
  "mobile-dieux": { game: () => cityAt(6, 170), select: "acropolis", mobile: true },
  recherche: { game: working, screen: "research" },
  "mobile-archipel": { game: trading, screen: "archipelago", mobile: true, click: ".island-name:text-is('Délos')" },
  "mobile-recherche": { game: working, screen: "research", mobile: true },
  "mobile-debut": { game: () => newGame(Date.now()), mobile: true },
  "mobile-pressoir": { game: working, mobile: true, select: "winepress" },
};

// Every scene also exists in light mode, under the name `<scene>-clair`.
for (const [name, scene] of Object.entries(SCENES)) SCENES[`${name}-clair`] = { ...scene, scheme: "light" };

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
