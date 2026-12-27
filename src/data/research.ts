/** Research: five branches, each learnt in order, paid with science. */

/** Multipliers start at 1 and additions at 0; each discovery adds its share. */
export interface Perks {
  wood: number;
  wine: number;
  gold: number;
  science: number;
  /** Room for citizens. */
  room: number;
  /** Flat happiness. */
  mood: number;
  cost: number;
  buildTime: number;
  /** Extra waiting sites. */
  sites: number;
  sailTime: number;
  hold: number;
  /** What the other islands give for our goods. */
  price: number;
  ships: number;
  /** Strength of our soldiers and ships. */
  power: number;
  upkeep: number;
  loot: number;
  /** Storms met by an odyssey. */
  danger: number;
}

export const NO_PERKS: Perks = {
  wood: 1,
  wine: 1,
  gold: 1,
  science: 1,
  room: 1,
  mood: 0,
  cost: 1,
  buildTime: 1,
  sites: 0,
  sailTime: 1,
  hold: 1,
  price: 1,
  ships: 0,
  power: 1,
  upkeep: 1,
  loot: 1,
  danger: 1,
};

export interface Tech {
  name: string;
  effect: string;
  perks: Partial<Perks>;
}

export const BRANCHES = {
  economy: {
    name: "Économie",
    techs: [
      { name: "Scies de bronze", effect: "Bois +15 %", perks: { wood: 0.15 } },
      { name: "Taille de la vigne", effect: "Vin +20 %", perks: { wine: 0.2 } },
      { name: "Monnaie frappée", effect: "Or +25 %", perks: { gold: 0.25 } },
      { name: "Contremaîtres", effect: "Bois et vin +20 %", perks: { wood: 0.2, wine: 0.2 } },
    ],
  },
  city: {
    name: "Vie de la cité",
    techs: [
      { name: "Puits publics", effect: "Habitants au plus +10 %", perks: { room: 0.1 } },
      { name: "Fêtes et concours", effect: "Bonheur +8", perks: { mood: 8 } },
      { name: "Plans d’architecte", effect: "Constructions 10 % moins chères", perks: { cost: -0.1 } },
      { name: "Aqueduc", effect: "Habitants au plus +15 %, bonheur +8", perks: { room: 0.15, mood: 8 } },
    ],
  },
  knowledge: {
    name: "Savoir",
    techs: [
      { name: "Écriture", effect: "Un chantier de plus en attente", perks: { sites: 1 } },
      { name: "Géométrie", effect: "Chantiers 15 % plus courts", perks: { buildTime: -0.15 } },
      { name: "Bibliothèque", effect: "Science +25 %", perks: { science: 0.25 } },
      {
        name: "Machines de levage",
        effect: "Deux chantiers de plus en attente, 15 % plus courts",
        perks: { sites: 2, buildTime: -0.15 },
      },
    ],
  },
  sea: {
    name: "Navigation",
    techs: [
      { name: "Cartes marines", effect: "Voyages 20 % plus courts", perks: { sailTime: -0.2 } },
      { name: "Coques profondes", effect: "Cales +40 %", perks: { hold: 0.4 } },
      { name: "Comptoirs", effect: "Échanges 15 % plus avantageux", perks: { price: 0.15 } },
      { name: "Navire amiral", effect: "Un navire de plus, cales +40 %", perks: { ships: 1, hold: 0.4 } },
    ],
  },
  war: {
    name: "Art de la guerre",
    techs: [
      { name: "Phalange", effect: "Force de l’armée +15 %", perks: { power: 0.15 } },
      { name: "Intendance", effect: "Soldes 30 % moins chères", perks: { upkeep: -0.3 } },
      { name: "Parts de prise", effect: "Butin +30 %", perks: { loot: 0.3 } },
      { name: "Stratèges", effect: "Force de l’armée +25 %", perks: { power: 0.25 } },
    ],
  },
} as const satisfies Record<string, { name: string; techs: readonly Tech[] }>;

export type Branch = keyof typeof BRANCHES;
export const BRANCH_IDS = Object.keys(BRANCHES) as Branch[];

/** Science for the first to the fourth discovery of a branch. */
export const TECH_COST = [40, 300, 1800, 9000] as const;

const known = new Map<string, Perks>();

/** Sum of the discoveries. Read many times per second, so each combination is computed once. */
export function perksOf(research: Record<Branch, number>): Perks {
  const key = `${research.economy}${research.city}${research.knowledge}${research.sea}${research.war}`;
  const cached = known.get(key);
  if (cached) return cached;
  const out = { ...NO_PERKS };
  for (const branch of BRANCH_IDS)
    for (const { perks } of BRANCHES[branch].techs.slice(0, research[branch]))
      for (const [name, value] of Object.entries(perks) as [keyof Perks, number][]) out[name] += value;
  known.set(key, out);
  return out;
}
