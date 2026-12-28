/**
 * Browser test kit: opens the built game in Chrome (Playwright) and takes screenshots.
 *
 * Environment: ESSAI_URL (served build, default http://127.0.0.1:4173/), ESSAI_OUT (screenshot folder,
 * default /tmp/cyclades-essai), CHROME (browser binary, default /usr/bin/google-chrome), ESSAI_ANGLE (graphics
 * backend, default swiftshader; "vulkan" uses the graphics card and is much faster).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";
import type { BuildingKind } from "../../src/data/city.ts";
import { ageAt } from "../../src/data/ages.ts";
import { isUnique } from "../../src/data/unique.ts";
import { newGame, type GameState } from "../../src/game/state.ts";
import { SAVE_KEY, SAVE_VERSION } from "../../src/save/save.ts";

const URL = process.env.ESSAI_URL ?? "http://127.0.0.1:4173/";
const OUT = process.env.ESSAI_OUT ?? "/tmp/cyclades-essai";

const ANGLE = process.env.ESSAI_ANGLE ?? "swiftshader";

const VIEWPORTS = {
  bureau: { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1 },
  /** Small, for scenarios that need speed more than looks. */
  geste: { viewport: { width: 900, height: 600 }, deviceScaleFactor: 0.5 },
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
} as const;

const errors: string[] = [];

export async function launch(): Promise<Browser> {
  mkdirSync(OUT, { recursive: true });
  return chromium.launch({
    executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
    args: [`--use-angle=${ANGLE}`, "--enable-unsafe-swiftshader", "--enable-gpu", "--ignore-gpu-blocklist"],
  });
}

/** A city with every building at `level`, and the citizens and stocks that go with it. */
export function cityAt(level: number, population: number, extra: Partial<GameState> = {}): GameState {
  const s = newGame(Date.now());
  for (const kind of Object.keys(s.levels) as BuildingKind[]) if (!isUnique(kind)) s.levels[kind] = level;
  const wine = Math.min(8 * level, Math.round(population * 0.25));
  return {
    ...s,
    population,
    stocks: {
      wood: 200 * 1.6 ** level,
      wine: 100 * 1.6 ** level,
      gold: 90 * 1.7 ** level,
      science: 500 * level,
      marble: 30 * level,
      crystal: 12 * level,
      sulphur: 9 * level,
    },
    research: { economy: 2, city: 1, knowledge: 1, sea: 1, war: 1 },
    goals: 11,
    age: ageAt(level),
    workers: { wood: Math.round(population * 0.3), wine, science: Math.min(5 * level, Math.round(population * 0.1)) },
    ...extra,
  };
}

/** Opens the game on a new browser profile, on `game` if given, last saved `away` milliseconds ago. */
export async function open(
  browser: Browser,
  device: keyof typeof VIEWPORTS,
  opts: {
    game?: GameState;
    away?: number;
    light?: string;
    scheme?: "light" | "dark";
    reduced?: boolean;
    arrival?: boolean;
  } = {},
): Promise<Page> {
  const context = await browser.newContext({
    ...VIEWPORTS[device],
    colorScheme: opts.scheme ?? "dark",
    reducedMotion: opts.reduced ? "reduce" : "no-preference",
  });
  const doc =
    opts.game && JSON.stringify({ v: SAVE_VERSION, savedAt: Date.now() - (opts.away ?? 0), state: opts.game });
  await context.addInitScript(
    ([key, save, light]) => {
      if (sessionStorage.getItem("essai")) return;
      sessionStorage.setItem("essai", "1");
      if (save) localStorage.setItem(key, save);
      localStorage.setItem("cyclades.light", light);
    },
    [SAVE_KEY, doc, opts.light ?? "matin"] as const,
  );
  // Tests never write to the production server; the page's own server is theirs.
  await context.route("https://cyclades.chinour.fr/**", (route) => route.abort());
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(URL);
  await page.waitForFunction(() => window.cyclades !== undefined);
  // Scenarios start from a camera at rest.
  if (!opts.arrival) await page.evaluate(() => window.cyclades.view.settle());
  return page;
}

/** Waits for the light and the camera to settle, then writes `<OUT>/<name>.png`. */
export async function shot(page: Page, name: string, wait = 6000): Promise<void> {
  await page.waitForTimeout(wait);
  const path = join(OUT, `${name}.png`);
  await page.screenshot({ path, timeout: 120_000 });
  console.log(path);
}

/** Closes the browser; fails if a page reported an error, other than the `expected` ones. */
export async function finish(browser: Browser, expected?: RegExp): Promise<void> {
  await browser.close();
  if (expected) errors.splice(0, errors.length, ...errors.filter((e) => !expected.test(e)));
  if (errors.length) {
    console.error(`Erreurs dans la page :\n${errors.join("\n")}`);
    process.exitCode = 1;
  }
}
