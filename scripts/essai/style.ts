/**
 * Screenshots of the style model. `node scripts/essai/style.ts [scene…]`, every scene by default; the software
 * renderer is slow, so run a few scenes per process, in parallel.
 */
import type { Page } from "playwright-core";
import type {} from "../../src/main.tsx";
import { finish, launch, open, shot } from "./kit.ts";

type Camera = [x: number, y: number, z: number, distance: number, polar?: number, azimuth?: number];

interface Scene {
  size?: string;
  hour?: string;
  camera?: Camera;
  select?: string;
  mobile?: boolean;
}

const SCENES: Record<string, Scene> = {
  "bourg-matin": {},
  "hameau-matin": { size: "Hameau" },
  "cite-midi": { size: "Cité", hour: "Midi" },
  "cite-couchant": { size: "Cité", hour: "Couchant" },
  "cite-nuit": { size: "Cité", hour: "Nuit" },
  "plan-agora": { size: "Cité", camera: [0, 2, 0, 40, 1.05, 0.25] },
  "plan-temple": { size: "Cité", camera: [-11, 11, -24, 42, 1.12, -0.35] },
  "plan-port": { size: "Cité", camera: [-7, 1, 10, 42, 1, -0.3] },
  "mobile-academie": { mobile: true, select: "academy" },
};

async function play(page: Page, scene: Scene): Promise<void> {
  if (scene.size) await page.click(`button:text-is("${scene.size}")`);
  if (scene.hour) await page.click(`button:text-is("${scene.hour}")`);
  await page.evaluate(({ camera, select }) => {
    if (camera) window.cyclades.view.look(...camera);
    if (select) window.cyclades.select(select);
    window.cyclades.view.settle();
  }, scene);
}

const names = process.argv.slice(2);
const browser = await launch();
for (const name of names.length ? names : Object.keys(SCENES)) {
  const page = await open(browser, SCENES[name].mobile ? "mobile" : "bureau");
  await play(page, SCENES[name]);
  await shot(page, name, 3500);
  console.log(await page.evaluate(() => window.cyclades.view.stats));
  await page.context().close();
}
await finish(browser);
