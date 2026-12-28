import { render } from "preact";
import { BUILDINGS, PLOT_IDS, type BuildingKind, type Slot } from "./data/city.ts";
import { ISLAND_IDS, ISLANDS } from "./data/archipelago.ts";
import { RESOURCES, tierOf } from "./data/balance.ts";
import { BRANCHES } from "./data/research.ts";
import { ageAt, GODS } from "./data/ages.ts";
import { RELICS, STOPS } from "./data/odyssey.ts";
import { advance } from "./game/advance.ts";
import { lairLoot, UNITS } from "./data/war.ts";
import { perksFor } from "./game/perks.ts";
import { BattleScreen } from "./battle.tsx";
import {
  answer,
  assign,
  attack,
  build,
  cancel,
  claim,
  delegate,
  fight,
  exhibit,
  greetAge,
  honour,
  learn,
  offerWonder,
  refound,
  raze,
  rubble,
  sail,
  setOut,
  settleColony,
  steerOdyssey,
  train,
} from "./game/commands.ts";
import { GOALS } from "./game/goals.ts";
import { stockAt } from "./game/economy.ts";
import { STAGES, WONDER_SLOT } from "./data/wonder.ts";
import { visitOf } from "./data/visitors.ts";
import { outcome } from "./game/visitors.ts";
import { useSite } from "./data/relief.ts";
import { eldersOnMap, newGame, slotOf, type Expedition, type GameState } from "./game/state.ts";
import type { Place, Route } from "./render/archipelago.ts";
import type { Hour } from "./render/light.ts";
import { Portraits } from "./render/portraits.ts";
import { CityView, type Tiers } from "./render/view.ts";
import { load, newer, readDoc, save, SAVE_KEY, SAVE_VERSION } from "./save/save.ts";
import { CloudSync } from "./save/sync.ts";
import { App, AWAY, type Absence, type Light, type Screen, type UiActions, type UiState } from "./ui/app.tsx";
import { scaleCost, usePortraits } from "./ui/parts.tsx";
import { fly } from "./ui/flights.ts";
import { IslandNames, Plaques } from "./ui/plaques.ts";
import { motion } from "./ui/motion.ts";
import { play } from "./ui/sound.ts";
import { amount, RESOURCE_NAMES } from "./ui/format.ts";
import "./ui/style.css";
import "./ui/battle.css";

declare global {
  interface Window {
    /** Debugging handle, used by scripts/essai. */
    cyclades: {
      view: CityView;
      readonly game: GameState;
      readonly battle: BattleScreen | null;
      select(id: string | null): void;
      go(screen: Screen): void;
    };
  }
}

const LIGHT_KEY = "cyclades.light";
const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
const ui = document.querySelector<HTMLElement>("#ui")!;
const touch = window.matchMedia("(pointer: coarse)").matches;

const field = document.querySelector<HTMLElement>("#battle")!;
/** The battle being fought on the screen. */
let battle: BattleScreen | null = null;

const portraits = new Portraits();
usePortraits(portraits);
const opened = load(localStorage, Date.now());
/** The world is built once, for one island and one map: another city reloads the page. */
const worldOf = (game: GameState): string => `${game.site}|${game.lineage.map((l) => l.site).join()}`;
const world = worldOf(opened.state);
useSite(opened.state.site);
const elders = eldersOnMap(opened.state).map((l) => l.site);
const view = new CityView(canvas, touch, elders);
const plaques = new Plaques(document.querySelector<HTMLElement>("#plaques")!, view, choose);
const islands = document.querySelector<HTMLElement>("#islands")!;
const names = new IslandNames(islands, view, chooseIsland, elders);

function readLight(): Light {
  const saved = localStorage.getItem(LIGHT_KEY);
  return saved === "matin" || saved === "midi" || saved === "couchant" || saved === "nuit" ? saved : "auto";
}

function hourOf(light: Light, now: number): Hour {
  if (light !== "auto") return light;
  const h = new Date(now).getHours();
  return h >= 21 || h < 6 ? "nuit" : h < 11 ? "matin" : h < 18 ? "midi" : "couchant";
}

/** What changed between two states, for the welcome-back message. */
function absence(before: GameState, from: number, after: GameState, now: number): Absence | null {
  if (now - from < AWAY) return null;
  return {
    lasted: now - from,
    landed: before.voyages.filter((v) => v.returns <= now).length,
    colonies: ISLAND_IDS.filter((id) => after.colonies[id].level > before.colonies[id].level).map((id) => [
      id,
      after.colonies[id].level,
    ]),
    reports: after.reports.filter((r) => r.at > from),
    odyssey:
      before.odyssey && !after.odyssey
        ? "home"
        : before.odyssey?.phase === "out" && after.odyssey?.phase === "stop"
          ? "stop"
          : null,
    wonder: after.wonder.stage > before.wonder.stage ? after.wonder.stage : 0,
    citizens: after.population - before.population,
    built: (Object.keys(after.levels) as BuildingKind[])
      .filter((k) => after.levels[k] > before.levels[k])
      .map((k) => [k, after.levels[k]]),
    gains: RESOURCES.map((r): [typeof r, number] => [
      r,
      Math.round(stockAt(after, r, now) - stockAt(before, r, from)),
    ]).filter(([, n]) => n !== 0),
  };
}

/** Time of the last save this tab wrote or read. */
let known = 0;

function start(): UiState {
  const now = Date.now();
  const { state: saved, savedAt } = opened;
  known = savedAt ?? 0;
  const game = advance(saved, now);
  return {
    game,
    now,
    screen: "city",
    selected: null,
    island: null,
    light: readLight(),
    absence: savedAt === null ? null : absence(saved, savedAt, game, now),
    news: [],
    founding: false,
    talk: null,
    unsaved: false,
    cloud: { status: "none" },
  };
}

const state = start();
const cloud = new CloudSync(
  localStorage,
  {
    now: Date.now,
    current() {
      tick();
      return { v: SAVE_VERSION, state: state.game };
    },
    adopt(doc) {
      const now = Date.now();
      const loaded = readDoc(doc, now);
      if (!loaded) return false;
      // Whatever was fought here belongs to the other game.
      leaveBattle();
      state.game = advance(loaded.state, now);
      state.now = now;
      state.absence = absence(loaded.state, loaded.savedAt ?? now, state.game, now);
      store();
      refresh();
      return true;
    },
    changed() {
      state.cloud = cloud.view;
      refresh();
    },
  },
  { lost: known === 0 },
);
state.cloud = cloud.view;
/** When the interface was last drawn. */
let drawn = 0;
let hovered: Slot | null = null;
let hoveredPlace: Place | null = null;

function refresh(): void {
  if (worldOf(state.game) !== world && !state.unsaved) {
    // Already saved by whoever changed it; saved again in case the change came from another device.
    store();
    if (!state.unsaved) return location.reload();
  }
  const { game, now } = state;
  const tiers = Object.fromEntries(
    Object.entries(game.levels).map(([k, l]) => [k, tierOf(k as BuildingKind, l)]),
  ) as Tiers;
  view.setCity(tiers, game.plots, game.population, game.queue[0]?.kind ?? null);
  view.setHour(hourOf(state.light, now));
  const shown = hovered ?? state.selected;
  view.highlight(shown);
  plaques.refresh(game, now, shown?.id ?? null);
  view.setRaid(game.raidAt);
  view.setRelics(game.shown);
  view.setPatron(game.god);
  view.setWonder(game.wonder.stage, game.wonder.ends > 0);
  view.setVisitor(game.visitor !== null, !drawn);
  view.setColonies(ISLAND_IDS.filter((id) => game.colonies[id].level > 0));
  names.refresh(game, hoveredPlace ?? state.island);
  view.highlightIsland(hoveredPlace ?? state.island);
  render(<App state={state} actions={actions} />, ui);
}

function store(): void {
  const now = Date.now();
  state.unsaved = !save(localStorage, state.game, now);
  known = now;
}

/** Runs a command at the current time, saves and redraws. */
function act(command: (game: GameState, now: number) => GameState): void {
  tick();
  const before = state.game;
  state.game = command(before, state.now);
  store();
  // A refused command leaves the city as it was: nothing to send.
  if (state.game !== before) cloud.edited();
  refresh();
}

/** Brings the game to the present. True when something happened. */
function tick(): boolean {
  const now = Date.now();
  const before = state.game;
  state.game = advance(before, now);
  // Back from a sleeping tab: same message as after closing the page.
  const since = state.now;
  state.absence = absence(before, since, state.game, now) ?? state.absence;
  state.now = now;
  if (!state.absence) {
    for (const v of before.voyages)
      if (v.returns <= now) {
        play("done");
        tell(`Retour de ${ISLANDS[v.island].name} : +${amount(v.amount)} ${RESOURCE_NAMES[v.resource]}`);
      }
    for (const id of ISLAND_IDS) {
      const { level } = state.game.colonies[id];
      if (level <= before.colonies[id].level) continue;
      play("done");
      tell(level === 1 ? `Colonie de ${ISLANDS[id].name} fondée` : `Colonie de ${ISLANDS[id].name}, niveau ${level}`);
    }
    for (const { unit, count, ends } of before.training)
      if (ends <= now) {
        play("done");
        tell(`${count} ${(count > 1 ? UNITS[unit].plural : UNITS[unit].name).toLowerCase()} de plus`);
      }
    const { stage } = state.game.wonder;
    if (stage > before.wonder.stage) {
      play("done");
      view.celebrateWonder();
      tell(
        stage === STAGES.length
          ? "Le Colosse est achevé !"
          : `Colosse : ${STAGES[stage - 1].name.toLowerCase()}, terminé`,
      );
    }
    if (state.game.visitor && !before.visitor) {
      play("done");
      tell("Une voile pourpre entre dans la baie");
    }
    const [trip, then] = [before.odyssey, state.game.odyssey];
    if (trip?.phase === "out" && then?.phase === "stop") {
      play(then.last!.storm ? "cancel" : "done");
      tell(then.last!.storm ? "Tempête dans la brume !" : `Terre ! ${STOPS[then.last!.place].name}`);
      if (then.last!.relic) tell(`Relique : ${RELICS[then.last!.relic].name}`);
    } else if (trip && !then) {
      play("done");
      tell("Le navire est revenu de la brume");
    }
    if (state.game.expedition?.battle && !before.expedition?.battle) {
      play("done");
      tell("Tes troupes sont devant le repaire : à toi de commander");
    }
    for (const r of state.game.reports.filter((r) => r.at > since)) {
      play(r.won ? "done" : "cancel");
      if (r.kind === "raid") tell(r.won ? "Raid repoussé !" : "Les pirates ont pillé la cité");
      else tell(r.won ? `Repaire ${r.level} pris !` : "L’assaut du repaire a échoué");
    }
    for (const kind of Object.keys(before.levels) as BuildingKind[])
      if (state.game.levels[kind] > before.levels[kind]) celebrate(kind, state.game.levels[kind]);
  }
  return state.game !== before;
}

let newsId = 0;
/** A site ends in front of the player: petals, a word and the lyre. */
function celebrate(kind: BuildingKind, level: number): void {
  view.celebrate(kind);
  play("done");
  tell(`${BUILDINGS[kind].name}, niveau ${level}`);
}

function tell(text: string): void {
  const id = ++newsId;
  state.news = [...state.news, { id, text }];
  setTimeout(() => {
    state.news = state.news.filter((n) => n.id !== id);
  }, 4500);
}

/** Where a building stands on the screen. */
const spotOf = (kind: BuildingKind) => view.anchor(slotOf(state.game.plots, kind)!, 1.5);

const actions: UiActions = {
  build(kind, plot) {
    const sites = state.game.queue.length;
    act((game, now) => build(game, kind, now, plot));
    const site = state.game.queue.at(-1);
    if (state.game.queue.length <= sites || !site) return;
    play("build");
    fly(portraits, site.paid, spotOf(kind));
  },
  cancel(index) {
    const site = state.game.queue[index];
    const spot = site && spotOf(site.kind);
    act((game, now) => cancel(game, index, now));
    if (!site) return;
    play("cancel");
    fly(portraits, site.paid, spot, true);
  },
  assign: (job, count) => act((game, now) => assign(game, job, count, now)),
  learn(branch) {
    const step = state.game.research[branch];
    act((game, now) => learn(game, branch, now));
    if (state.game.research[branch] === step) return;
    play("done");
    tell(`Découverte : ${BRANCHES[branch].techs[step].name}`);
  },
  sail(island, gives, count) {
    const out = state.game.voyages.length;
    act((game, now) => sail(game, island, gives, count, now));
    if (state.game.voyages.length <= out) return;
    play("build");
    fly(portraits, { [gives]: count }, view.islandAnchor("home"));
  },
  settle(island) {
    const { ends } = state.game.colonies[island];
    act((game, now) => settleColony(game, island, now));
    if (state.game.colonies[island].ends > ends) play("build");
  },
  train(unit, count) {
    const batches = state.game.training.length;
    act((game, now) => train(game, unit, count, now));
    if (state.game.training.length > batches) play("build");
  },
  attack(army) {
    act((game, now) => attack(game, army, now));
    if (!state.game.expedition) return;
    play("build");
    go("archipelago");
    // The whole map, to see the ships leave.
    chooseIsland(null);
  },
  command() {
    const trip = state.game.expedition;
    if (!trip?.battle || battle) return;
    const loot = scaleCost(lairLoot(trip.level), perksFor(state.game).loot);
    play("tap");
    battle = new BattleScreen(field, trip.battle, {
      level: trip.level,
      loot,
      save: (next) => act((game, now) => fight(game, next, now)),
      close() {
        leaveBattle();
        refresh();
      },
    });
  },
  delegate: () => act(delegate),
  honour(god) {
    act((game, now) => honour(game, god, now));
    if (state.game.god !== god) return;
    view.celebrate("temple");
    play("done");
    tell(`${GODS[god].name} protège la cité`);
  },
  greetAge() {
    act(greetAge);
    view.celebrate("palace");
    play("done");
  },
  openFounding() {
    state.founding = true;
    refresh();
  },
  closeFounding() {
    state.founding = false;
    refresh();
  },
  refound(site, heritage) {
    state.founding = false;
    play("done");
    act((game, now) => refound(game, site, heritage, now));
  },
  offerWonder(goods) {
    const before = state.game.wonder;
    act((game, now) => offerWonder(game, goods, now));
    if (state.game.wonder === before) return;
    play(state.game.wonder.ends ? "done" : "build");
    fly(portraits, goods, view.anchor(WONDER_SLOT, 2));
  },
  selectWonder() {
    go("city");
    choose(WONDER_SLOT);
  },
  receive() {
    go("city");
    const id = state.game.visitor;
    if (!id) return;
    state.selected = null;
    state.talk = { id, said: null };
    view.focusVisitor();
    play("tap");
    refresh();
  },
  answer(index) {
    tick();
    const id = state.game.visitor;
    if (!id) return actions.dismiss();
    const said = visitOf(id).answers[index];
    const result = outcome(state.game, said, state.now);
    act((game, now) => answer(game, index, now));
    if (state.game.visitor) return;
    state.talk = { id, said: { answer: said, result } };
    play("done");
    refresh();
    const card = document.querySelector(".audience")?.getBoundingClientRect();
    if (card) fly(portraits, result.get, { x: card.left + card.width / 2, y: card.top + 60 }, true);
  },
  dismiss() {
    state.talk = null;
    refresh();
  },
  setOut() {
    act(setOut);
    if (!state.game.odyssey) return;
    play("build");
    chooseIsland(null);
  },
  steerOdyssey(heading) {
    act((game, now) => steerOdyssey(game, heading, now));
    play("build");
  },
  exhibit(relic) {
    act((game, now) => exhibit(game, relic, now));
    play("tap");
  },
  claim() {
    const goal = GOALS[state.game.goals];
    const card = document.querySelector(".goal .reward")?.getBoundingClientRect();
    act((game, now) => claim(game, now));
    if (!card || GOALS[state.game.goals] === goal) return;
    play("done");
    fly(portraits, goal.reward, { x: card.left + 40, y: card.top + 10 }, true);
  },
  go,
  chooseIsland,
  setLight(light) {
    state.light = light;
    localStorage.setItem(LIGHT_KEY, light);
    refresh();
  },
  select(kind) {
    go("city");
    choose(kind && slotOf(state.game.plots, kind));
  },
  selectPlot() {
    go("city");
    const free = PLOT_IDS.find((id) => !state.game.plots[id]) ?? PLOT_IDS[0];
    choose(view.slot(free));
  },
  raze(kind) {
    const spot = spotOf(kind);
    const back = rubble(state.game, kind);
    act((game, now) => raze(game, kind, now));
    if (state.game.levels[kind]) return;
    play("cancel");
    fly(portraits, back, spot, true);
  },
  cloudLink: () => void cloud.link(),
  cloudClaim: (code) => cloud.claim(code),
  cloudChoose: (keep) => void cloud.choose(keep),
  closeAbsence() {
    state.absence = null;
    refresh();
  },
  restart() {
    leaveBattle();
    state.selected = state.island = state.talk = null;
    go("city");
    cloud.forget();
    act((_, now) => newGame(now));
  },
};

function leaveBattle(): void {
  battle?.close();
  battle = null;
}

function go(screen: Screen): void {
  if (screen === state.screen) return;
  state.screen = screen;
  state.selected = null;
  hovered = hoveredPlace = null;
  const out = screen === "archipelago";
  view.sail(out);
  islands.hidden = !out;
  document.querySelector<HTMLElement>("#plaques")!.hidden = screen !== "city";
  play("tap");
  refresh();
}

function chooseIsland(place: Place | null): void {
  if (place === "home") return go("city");
  if (place === "lair") return go("army");
  state.island = place;
  hoveredPlace = null;
  view.focusIsland(place);
  if (place) play("tap");
  refresh();
}

function choose(slot: Slot | null): void {
  state.selected = slot;
  hovered = null;
  if (slot) {
    view.focus(slot);
    play("tap");
  }
  refresh();
}

// A press that moves is a camera gesture, not a choice.
let press: { x: number; y: number } | null = null;
canvas.addEventListener("pointerdown", (e) => {
  press = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
});
canvas.addEventListener("pointerup", (e) => {
  if (!press || e.button !== 0 || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) return;
  if (state.screen === "archipelago") chooseIsland(view.pickIsland(e.clientX, e.clientY));
  else if (view.pickVisitor(e.clientX, e.clientY)) actions.receive();
  else choose(view.pick(e.clientX, e.clientY));
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || e.buttons) return;
  if (state.screen === "archipelago") {
    const place = view.pickIsland(e.clientX, e.clientY);
    if (place === hoveredPlace) return;
    hoveredPlace = place;
    canvas.style.cursor = place ? "pointer" : "grab";
    refresh();
    return;
  }
  const slot = view.pick(e.clientX, e.clientY);
  if (slot === hovered) return;
  hovered = slot;
  canvas.style.cursor = slot ? "pointer" : "grab";
  refresh();
});
canvas.addEventListener("pointerleave", () => {
  hovered = hoveredPlace = null;
  refresh();
});
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (battle) return battle.escape();
  if (state.absence) actions.closeAbsence();
  else if (ageAt(state.game.levels.palace) > state.game.age) actions.greetAge();
  else if (state.founding) actions.closeFounding();
  else if (state.talk) actions.dismiss();
  else if (state.screen === "archipelago" && state.island) chooseIsland(null);
  else if (state.screen !== "city") go("city");
  else choose(null);
});
window.addEventListener("resize", () => {
  view.resize();
  battle?.resize();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    store();
    void cloud.push();
  } else void cloud.check();
});
window.addEventListener("pagehide", () => {
  store();
  void cloud.push();
});
// Another device may be playing the same city.
setInterval(() => {
  if (!document.hidden) void cloud.check();
}, 60_000);
// Another tab of the game played: follow it, so the older state never overwrites the newer one.
window.addEventListener("storage", (e) => {
  const loaded = e.key === SAVE_KEY ? newer(localStorage, known, Date.now()) : null;
  if (!loaded) return;
  leaveBattle();
  state.game = loaded.state;
  known = loaded.savedAt!;
});

/** The ship of the odyssey is only seen on its way in and out of the mist. */
function mistRoute(trip: GameState["odyssey"]): Route[] {
  if (!trip || trip.phase === "stop" || (trip.phase === "out" && trip.stops)) return [];
  const way = trip.arrives - trip.leaves;
  return trip.phase === "out"
    ? [{ to: "mist", leaves: trip.leaves, returns: trip.arrives + way }]
    : [{ to: "mist", leaves: trip.leaves - way, returns: trip.arrives }];
}

/** While the battle waits, the ships lie off the lair. */
const lairRoute = ({ battle: waiting, leaves, strikes, returns }: Expedition): Route => {
  const way = strikes - leaves;
  return waiting ? { to: "lair", leaves: state.now - way, returns: state.now + way } : { to: "lair", leaves, returns };
};

/** Every ship at sea, ours and those of the expedition. */
const routes = ({ voyages, expedition, odyssey }: GameState): Route[] => [
  ...mistRoute(odyssey),
  ...voyages.map((v) => ({ to: v.island, leaves: v.leaves, returns: v.returns })),
  ...(expedition ? [lairRoute(expedition)] : []),
];

let last = 0;
let clock = 20;
let saved = 0;
function loop(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  clock += motion() === "none" ? 0 : dt;
  if (tick() || now - drawn > 250) {
    drawn = now;
    refresh();
  }
  // Only the tab being looked at writes on its own.
  if (now - saved > 10_000 && document.hasFocus()) {
    saved = now;
    store();
  }
  if (battle) battle.frame(dt);
  else view.frame(clock, dt, routes(state.game), state.now);
  if (state.screen === "city") plaques.place();
  names.place();
  requestAnimationFrame(loop);
}

window.cyclades = {
  view,
  get game() {
    return state.game;
  },
  get battle() {
    return battle;
  },
  select: (id) => choose(view.slot(id)),
  go,
};
refresh();
if (motion() === "full" && !state.absence) view.arrive();
void cloud.check();
requestAnimationFrame(loop);
