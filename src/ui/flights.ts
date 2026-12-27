import type { Cost, Resource } from "../data/balance.ts";
import type { Portraits } from "../render/portraits.ts";

const still = window.matchMedia("(prefers-reduced-motion: reduce)");

const centre = (el: Element): { x: number; y: number } => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** Sends the paid resources from the frieze to the building (or back, when refunded). */
export function fly(portraits: Portraits, cost: Cost, place: { x: number; y: number }, back = false): void {
  if (still.matches) return;
  for (const resource of Object.keys(cost) as Resource[]) {
    const niche = document.querySelector(`[data-stock="${resource}"] img`);
    if (!niche) continue;
    const [from, to] = back ? [place, centre(niche)] : [centre(niche), place];
    for (let i = 0; i < 5; i++) {
      const el = document.createElement("img");
      el.src = portraits.token(resource);
      el.className = "flying";
      el.alt = "";
      document.body.append(el);
      const spread = (i - 2) * 16;
      const at = (x: number, y: number, s: number): string =>
        `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})`;
      const flight = el.animate(
        [
          { transform: at(from.x, from.y, 0.5), opacity: 0 },
          {
            transform: at(from.x + spread, from.y + (back ? -40 : 46), 1),
            opacity: 1,
            offset: 0.25,
            easing: "ease-in",
          },
          { transform: at(to.x + spread * 0.4, to.y, 0.45), opacity: 0.9 },
        ],
        { duration: 620 + i * 60, delay: i * 45, fill: "both", easing: "ease-out" },
      );
      flight.onfinish = () => el.remove();
    }
  }
}
