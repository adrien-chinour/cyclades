import { BUILDINGS, SLOTS, type Slot } from "../data/city.ts";
import { offer } from "../game/commands.ts";
import { UNIQUE_FROM } from "../data/unique.ts";
import { STAGES, WONDER_FROM, WONDER_SLOT } from "../data/wonder.ts";
import { kindOn, type GameState } from "../game/state.ts";
import { ISLANDS } from "../data/archipelago.ts";
import { ODYSSEY_FROM } from "../data/odyssey.ts";
import { SITES } from "../data/sites.ts";
import { isElder, PLACE_IDS, type Place } from "../render/archipelago.ts";
import type { CityView } from "../render/view.ts";

/** Small plaques floating over the buildings: their level, and whether the next one is affordable. */
export class Plaques {
  private readonly items: { slot: (typeof SLOTS)[number]; el: HTMLElement; level: HTMLElement; name: HTMLElement }[];
  private readonly view: CityView;

  constructor(root: HTMLElement, view: CityView, choose: (slot: Slot) => void) {
    this.view = view;
    this.items = [...SLOTS, WONDER_SLOT].map((slot) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "plaque";
      el.addEventListener("click", () => choose(slot));
      const level = document.createElement("b");
      const name = document.createElement("span");
      el.append(level, name);
      root.append(el);
      return { slot, el, level, name };
    });
  }

  /** Text and state, a few times per second. */
  refresh(game: GameState, now: number, shown: string | null): void {
    for (const { slot, el, level, name } of this.items) {
      if (slot === WONDER_SLOT) {
        const { stage, ends } = game.wonder;
        if (name.textContent !== "Colosse") name.textContent = "Colosse";
        const count = stage ? `${stage}/${STAGES.length}` : "+";
        if (level.textContent !== count) level.textContent = count;
        el.classList.toggle("working", ends > 0);
        el.classList.toggle("open", slot.id === shown);
        el.hidden = game.levels.palace < WONDER_FROM && slot.id !== shown;
        continue;
      }
      const kind = kindOn(game.plots, slot);
      const title = kind ? BUILDINGS[kind].name : "Terrain libre";
      if (name.textContent !== title) name.textContent = title;
      const next = kind && offer(game, kind, now);
      const open = next !== null || game.levels.palace >= UNIQUE_FROM;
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
      // In front of the pedestal, never across the statue.
      const { x, y } =
        slot === WONDER_SLOT
          ? this.view.anchor({ ...slot, z: slot.z + 3.6 }, 0)
          : this.view.anchor(slot, /\d/.test(level.textContent) ? 4.6 : 2.2);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
}

/** `elders`: sites of the older cities on the map. */
const nameOf = (place: Place, elders: readonly number[]): string =>
  isElder(place)
    ? SITES[elders[Number(place.at(-1))]].name
    : place === "home"
      ? "Ta cité"
      : place === "lair"
        ? "Repaire"
        : place === "mist"
          ? "La brume"
          : ISLANDS[place].name;

/** Names of the islands on the map. */
export class IslandNames {
  private readonly items: { place: Place; el: HTMLElement }[];
  private readonly elders: readonly number[];
  private readonly root: HTMLElement;
  private readonly view: CityView;

  constructor(root: HTMLElement, view: CityView, choose: (place: Place) => void, elders: readonly number[]) {
    this.root = root;
    this.view = view;
    this.elders = elders;
    this.items = [...PLACE_IDS, ...elders.map((_, i) => `elder${i}` as Place)].map((place) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "island-name";
      el.textContent = nameOf(place, elders);
      el.addEventListener("click", () => choose(place));
      root.append(el);
      return { place, el };
    });
  }

  refresh(game: GameState, shown: Place | null): void {
    for (const { place, el } of this.items) {
      el.classList.toggle(
        "far",
        place === "lair"
          ? !game.levels.shipyard
          : place === "mist"
            ? game.levels.palace < ODYSSEY_FROM
            : place !== "home" && !isElder(place) && game.levels.harbor < ISLANDS[place].harbor,
      );
      el.classList.toggle("open", place === shown);
      el.classList.toggle("calls", place === "mist" && game.odyssey?.phase === "stop");
      const level =
        place !== "home" && place !== "lair" && place !== "mist" && !isElder(place) ? game.colonies[place].level : 0;
      const text = `${nameOf(place, this.elders)}${level ? ` · ${level}` : ""}`;
      if (el.textContent !== text) el.textContent = text;
    }
  }

  place(): void {
    if (this.root.hidden) return;
    for (const { place, el } of this.items) {
      const { x, y } = this.view.islandAnchor(place);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
}
