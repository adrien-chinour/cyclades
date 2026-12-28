import { createVigie } from "@adrien-chinour/vigie";
import { VERSION } from "../data/version.ts";
import { catalog } from "./catalog.ts";

const STATS_KEY = "cyclades.stats";

function read(): boolean {
  try {
    return localStorage.getItem(STATS_KEY) !== "non";
  } catch {
    return true;
  }
}
let on = read();
export const statsOn = (): boolean => on;
export function setStats(value: boolean): void {
  on = value;
  try {
    if (value) localStorage.removeItem(STATS_KEY);
    else {
      localStorage.setItem(STATS_KEY, "non");
      // The device id has no use any more.
      localStorage.removeItem("vigie.cyclades");
    }
  } catch {
    // Storage refused: the choice holds for this visit.
  }
}

/** Anonymous statistics and errors, relayed by our own server (POST /api/vigie). */
export const vigie = createVigie({
  project: "cyclades",
  release: VERSION,
  // The development server has no API.
  endpoint: import.meta.env.PROD ? "/api/vigie" : undefined,
  catalog,
  enabled: statsOn,
});

/** Counts frames; reports their rate over each minute the game is looked at. */
export function watchFrames(report = (fps: number) => vigie.metric("fps", fps)): (now: number) => void {
  let frames = 0;
  let time = 0;
  let last: number | null = null;
  return (now) => {
    const gap = last === null ? Infinity : now - last;
    last = now;
    // A hidden tab draws nothing: that time does not count.
    if (gap > 1000) return;
    frames++;
    time += gap;
    if (time < 60_000) return;
    report(Math.round((frames * 1000) / time));
    frames = time = 0;
  };
}
