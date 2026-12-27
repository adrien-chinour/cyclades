import { BUILDINGS, SLOTS, type BuildingKind, type Slot } from "../data/city.ts";
import { offer } from "../game/commands.ts";
import type { GameState } from "../game/state.ts";
import type { CityView } from "../render/view.ts";

/** Small plaques floating over the buildings: their level, and whether the next one is affordable. */
export class Plaques {
  private readonly items: { slot: (typeof SLOTS)[number]; el: HTMLElement; level: HTMLElement }[];
  private readonly view: CityView;

  constructor(root: HTMLElement, view: CityView, choose: (slot: Slot) => void) {
    this.view = view;
    this.items = SLOTS.map((slot) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "plaque";
      el.addEventListener("click", () => choose(slot));
      const level = document.createElement("b");
      const name = document.createElement("span");
      name.textContent = slot.kind ? BUILDINGS[slot.kind].name : "Emplacement libre";
      el.append(level, name);
      root.append(el);
      return { slot, el, level };
    });
  }

  /** Text and state, a few times per second. */
  refresh(game: GameState, now: number, shown: string | null): void {
    for (const { slot, el, level } of this.items) {
      const kind: BuildingKind | null = slot.kind;
      const next = kind && offer(game, kind, now);
      const open = next !== null && next.refusal !== "later";
      const text = kind && game.levels[kind] ? String(game.levels[kind]) : open ? "+" : "";
      if (level.textContent !== text) level.textContent = text;
      el.classList.toggle("ready", next !== null && next.refusal === null);
      el.classList.toggle("working", game.queue[0]?.kind === kind && kind !== null);
      el.classList.toggle("open", slot.id === shown);
      el.hidden = !open && slot.id !== shown;
    }
  }

  /** Follows the camera, every frame. */
  place(): void {
    for (const { slot, el, level } of this.items) {
      if (el.hidden) continue;
      const { x, y } = this.view.anchor(slot, /\d/.test(level.textContent) ? 4.6 : 2.2);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
}
