/** How much moves: everything, only the slow life of the world, or nothing. */
export type Motion = "full" | "soft" | "none";

const KEY = "cyclades.motion";
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

/** The player's choice, else what the device asks: "reduce" stills the interface, never the city. */
export function motion(): Motion {
  const saved = localStorage.getItem(KEY);
  if (saved === "full" || saved === "soft" || saved === "none") return saved;
  return reduced.matches ? "soft" : "full";
}

/** The stylesheet reads the level on the root element. */
function apply(): void {
  document.documentElement.dataset.motion = motion();
}

export function setMotion(value: Motion): void {
  localStorage.setItem(KEY, value);
  apply();
}

reduced.addEventListener("change", apply);
apply();
