/**
 * Browser test kit: opens the built game in Chrome (Playwright) and takes screenshots.
 *
 * Environment: ESSAI_URL (served build, default http://127.0.0.1:4173/), ESSAI_OUT (screenshot folder,
 * default /tmp/cyclades-essai), CHROME (browser binary, default /usr/bin/google-chrome).
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";

const URL = process.env.ESSAI_URL ?? "http://127.0.0.1:4173/";
const OUT = process.env.ESSAI_OUT ?? "/tmp/cyclades-essai";

const VIEWPORTS = {
  bureau: { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1 },
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
} as const;

const errors: string[] = [];

export async function launch(): Promise<Browser> {
  mkdirSync(OUT, { recursive: true });
  return chromium.launch({
    executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
}

export async function open(browser: Browser, device: keyof typeof VIEWPORTS): Promise<Page> {
  const page = await (await browser.newContext(VIEWPORTS[device])).newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(URL);
  await page.waitForFunction(() => window.cyclades !== undefined);
  return page;
}

/** Waits for the light and the camera to settle, then writes `<OUT>/<name>.png`. */
export async function shot(page: Page, name: string, wait = 6000): Promise<void> {
  await page.waitForTimeout(wait);
  const path = join(OUT, `${name}.png`);
  await page.screenshot({ path, timeout: 120_000 });
  console.log(path);
}

/** Closes the browser; fails if a page reported an error. */
export async function finish(browser: Browser): Promise<void> {
  await browser.close();
  if (errors.length) {
    console.error(`Erreurs dans la page :\n${errors.join("\n")}`);
    process.exitCode = 1;
  }
}
