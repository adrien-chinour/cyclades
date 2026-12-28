import { render } from "preact";
import { distance } from "./data/tactics.ts";
import type { Cost } from "./data/balance.ts";
import {
  autoStep,
  bestStrike,
  endTurn,
  guard,
  land,
  present,
  reach,
  soldiers,
  strike,
  strikes,
  swap,
  walk,
  type Battle,
  type Result,
} from "./game/tactics.ts";
import { BattleView, type Mark } from "./render/battle.ts";
import { BattleApp, Labels, type BattleActions, type BattleUi } from "./ui/battle.tsx";
import { motion } from "./ui/motion.ts";
import { play } from "./ui/sound.ts";

export interface BattleHost {
  level: number;
  loot: Cost;
  /** Every order is kept: the battle can be left and found again. */
  save: (battle: Battle) => void;
  close: () => void;
}

/** The battle over the city: its own canvas, and the orders of the player. */
export class BattleScreen {
  readonly ui: BattleUi;
  readonly view: BattleView;
  private readonly host: BattleHost;
  private readonly root: HTMLElement;
  private readonly canvas = document.createElement("canvas");
  private readonly labels = document.createElement("div");
  private readonly cards = document.createElement("div");
  /** Soldiers shown on the labels: they change when the blow lands, not before. */
  private readonly counts = new Map<number, number>();
  private closed = false;
  private press: { x: number; y: number } | null = null;

  constructor(root: HTMLElement, battle: Battle, host: BattleHost) {
    this.root = root;
    this.host = host;
    this.labels.className = "labels";
    this.cards.className = "cards";
    root.append(this.canvas, this.labels, this.cards);
    root.hidden = false;
    this.ui = {
      battle,
      level: host.level,
      loot: host.loot,
      chosen: null,
      moving: null,
      aim: null,
      far: null,
      undo: null,
      busy: false,
      auto: false,
      leaving: false,
    };
    this.view = new BattleView(this.canvas, motion() === "none");
    this.recount();
    this.view.show(battle);
    this.canvas.addEventListener("pointerdown", (e) => {
      this.press = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
    });
    this.canvas.addEventListener("pointerup", (e) => {
      // A press that moves is a camera gesture, not an order.
      if (this.press && Math.hypot(e.clientX - this.press.x, e.clientY - this.press.y) < 9)
        this.tap(this.view.pick(e.clientX, e.clientY, this.ui.battle));
      this.press = null;
    });
    // Left while the pirates were playing: they finish their turn.
    if (battle.landed) void this.machine();
    this.draw();
  }

  /** `dt` in seconds. */
  frame(dt: number): void {
    this.view.render(dt);
    for (const el of this.labels.children as HTMLCollectionOf<HTMLElement>) {
      const at = this.view.above(Number(el.dataset.id));
      el.hidden = !at;
      if (at) el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`;
    }
  }

  resize(): void {
    this.view.resize();
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    render(null, this.cards);
    render(null, this.labels);
    this.view.dispose();
    this.root.replaceChildren();
    this.root.hidden = true;
  }

  escape(): void {
    if (this.ui.battle.over) return void (this.ui.busy || this.host.close());
    if (this.ui.leaving) this.actions.stay();
    else if (this.ui.chosen !== null) this.tap(null);
    else this.host.close();
  }

  private recount(): void {
    this.counts.clear();
    for (const t of this.ui.battle.troops) this.counts.set(t.id, soldiers(t));
  }

  private marks(): Map<number, Mark> {
    const out = new Map<number, Mark>();
    const { battle, aim, chosen, moving } = this.ui;
    if (!battle.landed) {
      const one = battle.troops.find((t) => t.id === moving);
      return one ? out.set(one.at, "chosen") : out;
    }
    const troop = battle.troops.find((t) => t.id === chosen);
    if (this.ui.busy || this.ui.auto || battle.over || !troop) return out;
    if (troop.side === "them") {
      // Where it could go on its turn.
      for (const c of reach(battle, { ...troop, walked: false, done: false }).keys()) out.set(c, "danger");
      return out.set(troop.at, "chosen");
    }
    for (const c of reach(battle, troop).keys()) out.set(c, "walk");
    // Once a target is chosen, only that one stays lit.
    for (const s of strikes(battle, troop).filter((o) => !aim || o.target === aim.target))
      out.set(battle.troops.find((t) => t.id === s.target)!.at, "strike");
    out.set(troop.at, "chosen");
    if (aim) out.set(aim.from, "from");
    return out;
  }

  private draw(): void {
    if (this.closed) return;
    const shown = this.marks();
    this.view.mark(shown);
    const prey = new Set(
      present(this.ui.battle, "them")
        .filter((t) => shown.get(t.at) === "strike")
        .map((t) => t.id),
    );
    render(<BattleApp ui={this.ui} actions={this.actions} />, this.cards);
    render(
      <Labels battle={this.ui.battle} counts={this.counts} prey={prey} tap={this.actions.tapTroop} />,
      this.labels,
    );
  }

  private float(id: number, killed: number): void {
    const at = this.view.above(id);
    if (!at || !killed) return;
    const el = document.createElement("span");
    el.className = "loss";
    el.textContent = `−${killed}`;
    el.style.left = `${at.x}px`;
    el.style.top = `${at.y - 24}px`;
    this.root.append(el);
    setTimeout(() => el.remove(), 1100);
  }

  /** Takes a new state and plays what led to it. False when the screen was closed meanwhile. */
  private async live({ battle, happened }: Result): Promise<boolean> {
    this.ui.battle = battle;
    this.ui.busy = true;
    this.host.save(battle);
    this.draw();
    for (const h of happened) {
      await this.view.play(h, battle, () => {
        if (h.type !== "hit" || this.closed) return;
        play("build");
        this.counts.set(h.target, h.left);
        this.float(h.target, h.killed);
        this.draw();
      });
      if (this.closed) return false;
    }
    this.view.refresh(battle);
    this.ui.busy = false;
    if (battle.over) {
      this.ui.auto = false;
      play(battle.over === "won" ? "done" : "cancel");
    }
    this.draw();
    return true;
  }

  /** Group to order next: one that can strike, if there is any. */
  private next(): number | null {
    const waiting = present(this.ui.battle, "us").filter((t) => !t.done);
    return (waiting.find((t) => strikes(this.ui.battle, t).length) ?? waiting[0])?.id ?? null;
  }

  /** An order from the player, then the pirates if everyone has played. */
  private async order(result: Result): Promise<void> {
    const { ui } = this;
    if (result.battle === ui.battle) return;
    const walked = result.happened.every((h) => h.type === "walk");
    ui.undo = walked ? ui.battle : null;
    ui.aim = ui.far = null;
    if (!(await this.live(result))) return;
    if (ui.auto) return this.machine();
    if (!walked) {
      ui.chosen = this.next();
      if (ui.chosen === null) return this.finishTurn();
    }
    this.draw();
  }

  private async finishTurn(): Promise<void> {
    if (this.ui.battle.over) return;
    Object.assign(this.ui, { chosen: null, aim: null, far: null, undo: null });
    if (await this.live(endTurn(this.ui.battle))) await this.machine();
  }

  /** The machine plays while it is its turn: the pirates, or everyone in automatic mode. */
  private async machine(): Promise<void> {
    const { ui } = this;
    while (!ui.battle.over && (ui.battle.side === "them" || ui.auto))
      if (!(await this.live(autoStep(ui.battle)))) return;
    if (!ui.battle.over) ui.chosen = this.next();
    this.draw();
  }

  private tap(c: number | null): void {
    const { ui } = this;
    const { battle } = ui;
    const there = c === null ? undefined : present(battle).find((t) => t.at === c);
    if (!battle.landed) {
      if (there?.side === "us") this.actions.move(there.id);
      return;
    }
    if (ui.busy || ui.auto || battle.over || battle.side !== "us") return;
    const troop = battle.troops.find((t) => t.id === ui.chosen && t.side === "us");
    if (there?.side === "them" && troop && !troop.done) {
      if (ui.aim?.target === there.id) return this.actions.strike();
      ui.aim = bestStrike(battle, troop, there.id);
      // Out of reach: the group stays chosen and is offered to come closer.
      ui.far = ui.aim ? null : there.id;
      play("tap");
      return this.draw();
    }
    if (!there && c !== null && troop && reach(battle, troop).has(c)) return void this.order(walk(battle, troop.id, c));
    if (there?.id !== ui.chosen) ui.undo = null;
    ui.aim = ui.far = null;
    ui.chosen = there?.id ?? null;
    play("tap");
    this.draw();
  }

  private readonly actions: BattleActions = {
    move: (id) => {
      const { ui } = this;
      play("tick");
      if (ui.moving === null || ui.moving === id) ui.moving = ui.moving === id ? null : id;
      else {
        ui.battle = swap(ui.battle, ui.moving, id);
        ui.moving = null;
        this.view.show(ui.battle);
        this.host.save(ui.battle);
      }
      this.draw();
    },
    start: () => {
      play("build");
      this.ui.battle = land(this.ui.battle);
      this.ui.moving = null;
      this.ui.chosen = this.next();
      this.host.save(this.ui.battle);
      this.draw();
    },
    aimAt: (foe) => {
      const troop = this.ui.battle.troops.find((t) => t.id === this.ui.chosen);
      this.ui.aim = troop ? bestStrike(this.ui.battle, troop, foe) : null;
      play("tap");
      this.draw();
    },
    approach: () => {
      const { battle, chosen, far } = this.ui;
      const troop = battle.troops.find((t) => t.id === chosen);
      const foe = battle.troops.find((t) => t.id === far);
      if (!troop || !foe) return;
      const to = [...reach(battle, troop).keys()].reduce((x, y) => (distance(y, foe.at) < distance(x, foe.at) ? y : x));
      void this.order(walk(battle, troop.id, to));
    },
    tapTroop: (id) => this.tap(this.ui.battle.troops.find((t) => t.id === id)?.at ?? null),
    strike: () => {
      const { battle, chosen, aim } = this.ui;
      if (aim && chosen !== null) void this.order(strike(battle, chosen, aim));
    },
    dropAim: () => {
      this.ui.aim = null;
      this.draw();
    },
    guard: () => {
      if (this.ui.chosen !== null) void this.order(guard(this.ui.battle, this.ui.chosen));
    },
    undo: () => {
      const { ui } = this;
      if (!ui.undo) return;
      ui.battle = ui.undo;
      ui.undo = null;
      this.view.show(ui.battle);
      this.host.save(ui.battle);
      this.draw();
    },
    endTurn: () => void this.finishTurn(),
    toggleAuto: () => {
      const { ui } = this;
      if (!ui.battle.landed) this.actions.start();
      ui.auto = !ui.auto;
      Object.assign(ui, { chosen: null, aim: null, far: null, undo: null });
      this.draw();
      if (ui.auto && !ui.busy) void this.machine();
    },
    retreat: () => {
      this.ui.leaving = true;
      this.draw();
    },
    stay: () => {
      this.ui.leaving = false;
      this.draw();
    },
    giveUp: () => {
      this.host.save({ ...this.ui.battle, over: "lost" });
      play("cancel");
      this.host.close();
    },
    close: () => this.host.close(),
  };
}
