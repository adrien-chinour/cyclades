import { render } from "preact";
import { SHOWCASE, type Slot } from "./data/city.ts";
import { CityView } from "./render/view.ts";
import { App, slotName, type UiActions, type UiState } from "./ui/app.tsx";
import "./ui/style.css";

declare global {
  interface Window {
    /** Debugging handle, used by scripts/essai. */
    cyclades: { view: CityView; select(id: string | null): void };
  }
}

const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
const ui = document.querySelector<HTMLElement>("#ui")!;
const tag = document.querySelector<HTMLElement>("#tag")!;
const touch = window.matchMedia("(pointer: coarse)").matches;
const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const view = new CityView(canvas, touch);
const state: UiState = { hour: "matin", size: "bourg", tiers: { ...SHOWCASE.bourg.tiers }, selected: null };
let hovered: Slot | null = null;

function refresh(): void {
  view.setCity(state.tiers, SHOWCASE[state.size].houses);
  view.setHour(state.hour);
  const shown = hovered ?? state.selected;
  view.highlight(shown);
  tag.hidden = shown === null;
  if (shown) tag.textContent = slotName(shown);
  render(<App state={state} actions={actions} />, ui);
}

const actions: UiActions = {
  setHour(hour) {
    state.hour = hour;
    refresh();
  },
  setSize(size) {
    state.size = size;
    state.tiers = { ...SHOWCASE[size].tiers };
    refresh();
  },
  setTier(slot, tier) {
    if (slot.kind) state.tiers = { ...state.tiers, [slot.kind]: tier };
    refresh();
  },
  close() {
    state.selected = null;
    refresh();
  },
};

function choose(slot: Slot | null): void {
  state.selected = slot;
  hovered = null;
  if (slot) view.focus(slot);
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
  if (e.key === "Escape") actions.close();
});
window.addEventListener("resize", () => view.resize());

let last = 0;
let clock = 20;
function loop(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  clock += still ? 0 : dt;
  view.frame(clock, dt);
  const shown = hovered ?? state.selected;
  if (shown) {
    const p = view.anchor(shown);
    tag.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
  }
  requestAnimationFrame(loop);
}

window.cyclades = {
  view,
  select(id) {
    choose(view.slot(id));
  },
};
refresh();
requestAnimationFrame(loop);
