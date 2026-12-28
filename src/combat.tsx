import { render } from "preact";
import { distance, FIELDS, KIND_IDS, type Kind } from "./data/tactics.ts";
import {
  autoPlay,
  autoStep,
  bestStrike,
  endTurn,
  fallen,
  guard,
  newBattle,
  present,
  reach,
  soldiers,
  strike,
  strikes,
  walk,
  type Result,
} from "./game/tactics.ts";
import { BattleView, type Mark } from "./render/battle.ts";
import { BattleApp, Labels, type BattleActions, type BattleUi } from "./ui/battle.tsx";
import { play } from "./ui/sound.ts";
import "./ui/style.css";
import "./ui/battle.css";

/** Demo of the turn-based battles, apart from the game: it neither reads nor writes the player's city. */

const KEY = "cyclades.combat-demo";
const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
const labels = document.querySelector<HTMLElement>("#labels")!;
const root = document.querySelector<HTMLElement>("#ui")!;
const view = new BattleView(canvas, matchMedia("(prefers-reduced-motion: reduce)").matches);

const ui: BattleUi = {
  phase: "prepare",
  army: ["hoplite", "archer", "hoplite", "rider", "archer"],
  battle: newBattle(0, []),
  chosen: null,
  aim: null,
  far: null,
  undo: null,
  busy: false,
  auto: false,
  machine: null,
};
/** Soldiers shown on the labels: they change when the blow lands, not before. */
const counts = new Map<number, number>();
/** Changes with every battle: what was still playing for the last one stops. */
let round = 0;

function recount(): void {
  counts.clear();
  for (const t of ui.battle.troops) counts.set(t.id, soldiers(t));
}

function restore(): void {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Pick<BattleUi, "phase" | "army" | "battle"> | null;
    if (saved && FIELDS[saved.battle.field] && saved.battle.troops.length) Object.assign(ui, saved);
  } catch {
    // A demo battle that cannot be read is not worth keeping.
  }
}
const store = (): void =>
  localStorage.setItem(KEY, JSON.stringify({ phase: ui.phase, army: ui.army, battle: ui.battle }));

function marks(): Map<number, Mark> {
  const out = new Map<number, Mark>();
  const { battle } = ui;
  const troop = battle.troops.find((t) => t.id === ui.chosen);
  if (ui.phase !== "fight" || ui.busy || ui.auto || battle.over || !troop) return out;
  if (troop.side === "them") {
    // What it threatens: everything it could strike on its turn.
    const fresh = { ...troop, walked: false, done: false };
    for (const c of reach(battle, fresh).keys()) out.set(c, "danger");
    return out.set(troop.at, "chosen");
  }
  for (const c of reach(battle, troop).keys()) out.set(c, "walk");
  // Once a target is chosen, only that one stays lit.
  for (const s of strikes(battle, troop).filter((o) => !ui.aim || o.target === ui.aim.target))
    out.set(battle.troops.find((t) => t.id === s.target)!.at, "strike");
  out.set(troop.at, "chosen");
  if (ui.aim) out.set(ui.aim.from, "from");
  return out;
}

function draw(): void {
  const shown = marks();
  view.mark(shown);
  const prey = new Set(
    present(ui.battle, "them")
      .filter((t) => shown.get(t.at) === "strike")
      .map((t) => t.id),
  );
  render(<BattleApp ui={ui} actions={actions} />, root);
  render(<Labels battle={ui.battle} counts={counts} prey={prey} tap={actions.tapTroop} />, labels);
}

function prepare(): void {
  round++;
  Object.assign(ui, {
    phase: "prepare",
    chosen: null,
    aim: null,
    far: null,
    undo: null,
    busy: false,
    auto: false,
    machine: null,
  });
  ui.battle = newBattle(ui.battle.field, ui.army);
  recount();
  view.show(ui.battle);
  store();
  draw();
}

function float(id: number, killed: number): void {
  const at = view.above(id);
  if (!at || !killed) return;
  const el = document.createElement("span");
  el.className = "loss";
  el.textContent = `−${killed}`;
  el.style.left = `${at.x}px`;
  el.style.top = `${at.y - 24}px`;
  document.body.append(el);
  setTimeout(() => el.remove(), 1100);
}

/** Takes a new state and plays what led to it. False when the battle was left meanwhile. */
async function live({ battle, happened }: Result): Promise<boolean> {
  const mine = round;
  ui.battle = battle;
  ui.busy = true;
  store();
  draw();
  for (const h of happened) {
    await view.play(h, battle, () => {
      if (h.type !== "hit" || mine !== round) return;
      play("build");
      counts.set(h.target, h.left);
      float(h.target, h.killed);
      draw();
    });
    if (mine !== round) return false;
  }
  view.refresh(battle);
  ui.busy = false;
  if (battle.over && ui.phase === "fight") {
    const alone = autoPlay(newBattle(battle.field, ui.army));
    ui.machine = { won: alone.over === "won", fallen: fallen(alone, "us") };
    ui.auto = false;
    play(battle.over === "won" ? "done" : "cancel");
  }
  draw();
  return true;
}

/** Group to order next: one that can strike, if there is any. */
function nextGroup(): number | null {
  const waiting = present(ui.battle, "us").filter((t) => !t.done);
  return (waiting.find((t) => strikes(ui.battle, t).length) ?? waiting[0])?.id ?? null;
}

/** An order from the player, then the pirates if everyone has played. */
async function order(result: Result): Promise<void> {
  if (result.battle === ui.battle) return;
  const walked = result.happened.every((h) => h.type === "walk");
  ui.undo = walked ? ui.battle : null;
  ui.aim = ui.far = null;
  if (!(await live(result))) return;
  if (ui.auto) return machine();
  if (!walked) {
    ui.chosen = nextGroup();
    if (ui.chosen === null) return finishTurn();
  }
  draw();
}

async function finishTurn(): Promise<void> {
  if (ui.battle.over) return;
  Object.assign(ui, { chosen: null, aim: null, undo: null });
  if (await live(endTurn(ui.battle))) await machine();
}

/** The machine plays while it is its turn: the pirates, or everyone in automatic mode. */
async function machine(): Promise<void> {
  while (!ui.battle.over && (ui.battle.side === "them" || ui.auto)) if (!(await live(autoStep(ui.battle)))) return;
  if (!ui.battle.over) ui.chosen = nextGroup();
  draw();
}

const actions: BattleActions = {
  pickField(index) {
    ui.battle = newBattle(index, ui.army);
    play("tap");
    prepare();
  },
  turnGroup(slot) {
    ui.army = ui.army.map((k, i): Kind => (i === slot ? KIND_IDS[(KIND_IDS.indexOf(k) + 1) % KIND_IDS.length] : k));
    play("tick");
    prepare();
  },
  start() {
    play("build");
    ui.phase = "fight";
    ui.chosen = nextGroup();
    store();
    draw();
  },
  aimAt(foe) {
    const troop = ui.battle.troops.find((t) => t.id === ui.chosen);
    ui.aim = troop ? bestStrike(ui.battle, troop, foe) : null;
    play("tap");
    draw();
  },
  approach() {
    const troop = ui.battle.troops.find((t) => t.id === ui.chosen);
    const foe = ui.battle.troops.find((t) => t.id === ui.far);
    if (!troop || !foe) return;
    const cells = [...reach(ui.battle, troop).keys()];
    const to = cells.reduce((x, y) => (distance(y, foe.at) < distance(x, foe.at) ? y : x));
    void order(walk(ui.battle, troop.id, to));
  },
  tapTroop: (id) => tap(ui.battle.troops.find((t) => t.id === id)?.at ?? null),
  strike: () => void (ui.aim && ui.chosen !== null && order(strike(ui.battle, ui.chosen, ui.aim))),
  dropAim() {
    ui.aim = null;
    draw();
  },
  guard: () => void (ui.chosen !== null && order(guard(ui.battle, ui.chosen))),
  undo() {
    if (!ui.undo) return;
    ui.battle = ui.undo;
    ui.undo = null;
    view.show(ui.battle);
    store();
    draw();
  },
  endTurn: () => void finishTurn(),
  toggleAuto() {
    ui.auto = !ui.auto;
    Object.assign(ui, { chosen: null, aim: null, undo: null });
    draw();
    // Something still playing hands over to the machine by itself only on the pirates' turn.
    if (ui.auto && !ui.busy) void machine();
  },
  leave: prepare,
  replay() {
    prepare();
    actions.start();
  },
};

function tap(c: number | null): void {
  const { battle } = ui;
  if (ui.phase !== "fight" || ui.busy || ui.auto || battle.over || battle.side !== "us") return;
  const there = c === null ? undefined : present(battle).find((t) => t.at === c);
  const troop = battle.troops.find((t) => t.id === ui.chosen && t.side === "us");
  if (there?.side === "them" && troop) {
    if (ui.aim?.target === there.id) return actions.strike();
    const best = bestStrike(battle, troop, there.id);
    if (best) {
      ui.aim = best;
      play("tap");
      return draw();
    }
    // Out of reach: the group stays chosen and is offered to come closer.
    if (!troop.done) {
      ui.aim = null;
      ui.far = there.id;
      play("tap");
      return draw();
    }
  }
  if (!there && c !== null && troop && reach(battle, troop).has(c)) return void order(walk(battle, troop.id, c));
  if (there?.id !== ui.chosen) ui.undo = null;
  ui.aim = ui.far = null;
  ui.chosen = there?.id ?? null;
  play("tap");
  draw();
}

let down: { x: number; y: number } | null = null;
canvas.addEventListener("pointerdown", (e) => (down = e.isPrimary ? { x: e.clientX, y: e.clientY } : null));
canvas.addEventListener("pointerup", (e) => {
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 9) tap(view.pick(e.clientX, e.clientY, ui.battle));
  down = null;
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && ui.phase === "fight" && !ui.busy) tap(null);
});

let last = performance.now();
function frame(now: number): void {
  view.render(Math.min(0.1, (now - last) / 1000));
  last = now;
  for (const el of labels.children as HTMLCollectionOf<HTMLElement>) {
    const at = view.above(Number(el.dataset.id));
    el.hidden = !at;
    if (at) el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`;
  }
  requestAnimationFrame(frame);
}

declare global {
  interface Window {
    combat: { ui: BattleUi; view: BattleView };
  }
}
window.combat = { ui, view };

restore();
if (ui.phase === "prepare" || ui.battle.over) prepare();
else {
  recount();
  view.show(ui.battle);
  draw();
  // Closed while the pirates were playing: they finish their turn.
  void machine();
}
requestAnimationFrame(frame);
