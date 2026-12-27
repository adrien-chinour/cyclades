import { render } from "preact";
import { SLOTS, type BuildingKind, type Slot } from "./data/city.ts";
import { tierOf } from "./data/balance.ts";
import { advance, RESOURCES } from "./game/advance.ts";
import { assign, build, cancel } from "./game/commands.ts";
import { costOf } from "./data/balance.ts";
import { stockAt } from "./game/economy.ts";
import { newGame, type GameState } from "./game/state.ts";
import type { Hour } from "./render/light.ts";
import { Portraits } from "./render/portraits.ts";
import { CityView, type Tiers } from "./render/view.ts";
import { load, newer, save, SAVE_KEY } from "./save/save.ts";
import { App, AWAY, usePortraits, type Absence, type Light, type UiActions, type UiState } from "./ui/app.tsx";
import { fly } from "./ui/flights.ts";
import { paintMaterials } from "./ui/materials.ts";
import { Plaques } from "./ui/plaques.ts";
import { play } from "./ui/sound.ts";
import "./ui/style.css";

declare global {
  interface Window {
    /** Debugging handle, used by scripts/essai. */
    cyclades: { view: CityView; readonly game: GameState; select(id: string | null): void };
  }
}

const LIGHT_KEY = "cyclades.light";
const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
const ui = document.querySelector<HTMLElement>("#ui")!;
const touch = window.matchMedia("(pointer: coarse)").matches;
const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

paintMaterials();
const portraits = new Portraits();
usePortraits(portraits);
const view = new CityView(canvas, touch);
const plaques = new Plaques(document.querySelector<HTMLElement>("#plaques")!, view, choose);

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
  const { state: saved, savedAt } = load(localStorage, now);
  known = savedAt ?? 0;
  const game = advance(saved, now);
  return {
    game,
    now,
    selected: null,
    light: readLight(),
    absence: savedAt === null ? null : absence(saved, savedAt, game, now),
    news: [],
    unsaved: false,
  };
}

const state = start();
let hovered: Slot | null = null;

function refresh(): void {
  const { game, now } = state;
  const tiers = Object.fromEntries(Object.entries(game.levels).map(([k, l]) => [k, tierOf(l)])) as Tiers;
  view.setCity(tiers, game.population, game.queue[0]?.kind ?? null);
  view.setHour(hourOf(state.light, now));
  const shown = hovered ?? state.selected;
  view.highlight(shown);
  plaques.refresh(game, now, shown?.id ?? null);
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
  state.game = command(state.game, state.now);
  store();
  refresh();
}

/** Brings the game to the present. True when something happened. */
function tick(): boolean {
  const now = Date.now();
  const before = state.game;
  state.game = advance(before, now);
  // Back from a sleeping tab: same message as after closing the page.
  state.absence = absence(before, state.now, state.game, now) ?? state.absence;
  state.now = now;
  if (!state.absence)
    for (const kind of Object.keys(before.levels) as BuildingKind[])
      if (state.game.levels[kind] > before.levels[kind]) celebrate(kind, state.game.levels[kind]);
  return state.game !== before;
}

let newsId = 0;
/** A site ends in front of the player: petals, a sign and the lyre. */
function celebrate(kind: BuildingKind, level: number): void {
  const id = ++newsId;
  view.celebrate(kind);
  play("done");
  state.news = [...state.news, { id, kind, level }];
  setTimeout(() => {
    state.news = state.news.filter((n) => n.id !== id);
  }, 4500);
}

/** Where a building stands on the screen. */
const spotOf = (kind: BuildingKind) =>
  view.anchor(
    SLOTS.find((s) => s.kind === kind)!,
    1.5,
  );

const actions: UiActions = {
  build(kind) {
    const sites = state.game.queue.length;
    act((game, now) => build(game, kind, now));
    const site = state.game.queue.at(-1);
    if (state.game.queue.length <= sites || !site) return;
    play("build");
    fly(portraits, costOf(kind, site.level), spotOf(kind));
  },
  cancel(index) {
    const site = state.game.queue[index];
    act((game, now) => cancel(game, index, now));
    if (!site) return;
    play("cancel");
    fly(portraits, costOf(site.kind, site.level), spotOf(site.kind), true);
  },
  assign: (job, count) => act((game, now) => assign(game, job, count, now)),
  setLight(light) {
    state.light = light;
    localStorage.setItem(LIGHT_KEY, light);
    refresh();
  },
  select: (kind) => choose(SLOTS.find((s) => s.kind === kind && kind !== null) ?? null),
  closeAbsence() {
    state.absence = null;
    refresh();
  },
  restart() {
    state.selected = null;
    act((_, now) => newGame(now));
  },
};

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
  choose(view.pick(e.clientX, e.clientY));
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || e.buttons) return;
  const slot = view.pick(e.clientX, e.clientY);
  if (slot === hovered) return;
  hovered = slot;
  canvas.style.cursor = slot ? "pointer" : "grab";
  refresh();
});
canvas.addEventListener("pointerleave", () => {
  hovered = null;
  refresh();
});
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (state.absence) actions.closeAbsence();
  else choose(null);
});
window.addEventListener("resize", () => view.resize());
document.addEventListener("visibilitychange", () => {
  if (document.hidden) store();
});
window.addEventListener("pagehide", store);
// Another tab of the game played: follow it, so the older state never overwrites the newer one.
window.addEventListener("storage", (e) => {
  const loaded = e.key === SAVE_KEY ? newer(localStorage, known, Date.now()) : null;
  if (!loaded) return;
  state.game = loaded.state;
  known = loaded.savedAt!;
});

let last = 0;
let clock = 20;
let drawn = 0;
let saved = 0;
function loop(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  clock += still ? 0 : dt;
  if (tick() || now - drawn > 250) {
    drawn = now;
    refresh();
  }
  // Only the tab being looked at writes on its own.
  if (now - saved > 10_000 && document.hasFocus()) {
    saved = now;
    store();
  }
  view.frame(clock, dt);
  plaques.place();
  requestAnimationFrame(loop);
}

window.cyclades = {
  view,
  get game() {
    return state.game;
  },
  select: (id) => choose(view.slot(id)),
};
refresh();
requestAnimationFrame(loop);
