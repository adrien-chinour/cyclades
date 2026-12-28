import type { Perks } from "./research.ts";

/** The four ages of a city, and the god it honours. */

export interface Age {
  name: string;
  /** Palace level that begins it. */
  palace: number;
  text: string;
  /** What it opens, in the words of the player. */
  opens: readonly string[];
}

export const AGES: readonly Age[] = [
  { name: "Âge du Village", palace: 1, text: "Quelques toits au bord de l’eau.", opens: [] },
  {
    name: "Âge de la Cité",
    palace: 5,
    text: "Les voiles qui passent au large connaissent maintenant ton port. Les dieux aussi.",
    opens: [
      "Choisis au temple le dieu qui protégera la cité.",
      "Des visiteurs entreront dans la baie. Ils attendent ta réponse, même longtemps.",
      "Des pirates s’intéressent à tes réserves.",
    ],
  },
  {
    name: "Âge de la Puissance",
    palace: 10,
    text: "On parle de ta cité dans des ports où tu n’es jamais allé.",
    opens: [
      "Trois terrains attendent chacun un bâtiment unique. Tu en choisiras trois parmi six.",
      "Au nord-est de la carte, un navire peut entrer dans la brume.",
      "Tu peux changer de dieu protecteur.",
    ],
  },
  {
    name: "Âge de la Légende",
    palace: 15,
    text: "Il ne reste rien à prouver. Il reste à laisser une trace.",
    opens: [
      "Une merveille peut s’élever sur le rocher de la baie, en cinq étapes.",
      "Tu peux changer de dieu protecteur une dernière fois.",
    ],
  },
];

/** Age of a city, from 1 to 4. */
export const ageAt = (palace: number): number => AGES.filter((a) => palace >= a.palace).length;

export type GodId = "poseidon" | "athena" | "dionysos" | "ares" | "demeter" | "hermes";

export interface God {
  name: string;
  domain: string;
  gift: string;
  price: string;
  perks: Partial<Perks>;
}

/** Each god gives with one hand and takes with the other. */
export const GODS: Record<GodId, God> = {
  poseidon: {
    name: "Poséidon",
    domain: "la mer",
    gift: "Voyages 20 % plus courts, tempêtes 25 % plus rares",
    price: "Chantiers 15 % plus longs",
    perks: { sailTime: -0.2, danger: -0.25, buildTime: 0.15 },
  },
  athena: {
    name: "Athéna",
    domain: "la sagesse",
    gift: "Science +25 %, chantiers 10 % plus courts",
    price: "Or −15 %",
    perks: { science: 0.25, buildTime: -0.1, gold: -0.15 },
  },
  dionysos: {
    name: "Dionysos",
    domain: "la fête",
    gift: "Vin +25 %, bonheur +12",
    price: "Bois −12 %",
    perks: { wine: 0.25, mood: 12, wood: -0.12 },
  },
  ares: {
    name: "Arès",
    domain: "la guerre",
    gift: "Force de l’armée +20 %, butin +25 %",
    price: "Bonheur −10",
    perks: { power: 0.2, loot: 0.25, mood: -10 },
  },
  demeter: {
    name: "Déméter",
    domain: "les récoltes",
    gift: "Bois +15 %, habitants au plus +10 %",
    price: "Voyages 20 % plus longs",
    perks: { wood: 0.15, room: 0.1, sailTime: 0.2 },
  },
  hermes: {
    name: "Hermès",
    domain: "le commerce",
    gift: "Échanges 20 % plus avantageux, or +15 %",
    price: "Force de l’armée −15 %",
    perks: { price: 0.2, gold: 0.15, power: -0.15 },
  },
};
export const GOD_IDS = Object.keys(GODS) as GodId[];
