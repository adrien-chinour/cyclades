/**
 * Plays whole games with a simple player, to tune src/data/balance.ts.
 * `node scripts/equilibrage.ts [minutes between two visits…]`, 1, 60 and 480 by default.
 */
import { play } from "../src/game/bot.ts";

const span = (ms: number): string => {
  const m = Math.round(ms / 60_000);
  return m < 60 ? `${m} min` : m < 2880 ? `${(m / 60).toFixed(1)} h` : `${(m / 1440).toFixed(1)} j`;
};

for (const minutes of (process.argv.slice(2).length ? process.argv.slice(2) : ["1", "60", "480"]).map(Number)) {
  console.log(`\nUne visite toutes les ${minutes} min`);
  const { palace, goals, wonder, state, idle } = play(minutes, 14 * 24 * 60);
  for (const [level, at] of palace) if (level % 2 === 0 || level === 15) console.log(`  palais ${level} : ${span(at)}`);
  for (const [text, at] of goals) console.log(`  objectif ${span(at)} : ${text}`);
  if (wonder.length) console.log(`  étapes du Colosse : ${wonder.map(span).join(", ")}`);
  console.log(`  chantier à l'arrêt : ${Math.round(idle * 100)} % du temps`);
  console.log(
    `  fin : ${state.population} habitants, découvertes ${JSON.stringify(state.research)}, voyages ${JSON.stringify(state.trips)}, niveaux ${JSON.stringify(state.levels)}`,
  );
}
