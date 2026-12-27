import { ISLAND_IDS, ISLANDS } from "../data/archipelago.ts";
import type { Resource } from "../data/balance.ts";
import { COLONY_TRIPS, SETTLERS } from "../data/colonies.ts";
import type { Perks } from "../data/research.ts";
import type { ColonyOffer, Drill, Offer } from "../game/commands.ts";
import { HOUR } from "../game/economy.ts";

export const RESOURCE_NAMES: Record<Resource, string> = {
  wood: "bois",
  wine: "vin",
  gold: "or",
  science: "science",
  marble: "marbre",
  crystal: "cristal",
  sulphur: "soufre",
};
const SOME: Record<Resource, string> = {
  wood: "du bois",
  wine: "du vin",
  gold: "de l’or",
  science: "de la science",
  marble: "du marbre",
  crystal: "du cristal",
  sulphur: "du soufre",
};
const list = new Intl.ListFormat("fr");

const whole = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const short = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** 950 · 9 500 · 12,4 k · 1,2 M */
export function amount(n: number): string {
  const v = Math.floor(n);
  if (v < 10_000) return whole.format(v);
  return v < 999_950 ? `${short.format(v / 1000)} k` : `${short.format(v / 1e6)} M`;
}

export function rate(n: number): string {
  const v = Math.round(n);
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${amount(Math.abs(v))}/h`;
}

/** 45 s · 3 min 20 · 2 h 05 · 3 j 4 h */
export function span(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const pad = (n: number): string => String(n).padStart(2, "0");
  if (s < 60) return `${s} s`;
  if (s < 3600) return s % 60 ? `${Math.floor(s / 60)} min ${pad(s % 60)}` : `${s / 60} min`;
  const m = Math.floor(s / 60);
  if (m < 1440) return m % 60 ? `${Math.floor(m / 60)} h ${pad(m % 60)}` : `${m / 60} h`;
  return `${Math.floor(m / 1440)} j ${Math.floor((m % 1440) / 60)} h`;
}

/** Why the next level cannot start, in words the player can act on. */
export function refusalText(offer: Offer, rates: Record<Resource, number>): string | null {
  switch (offer.refusal) {
    case null:
      return null;
    case "max":
      return "Niveau maximal atteint.";
    case "queue":
      return "La file de chantiers est pleine.";
    case "palace":
      return `Améliore d’abord le palais au niveau ${offer.palace}.`;
    case "plot":
      return "Tes trois terrains sont pris.";
    case "warehouse":
      return "Trop cher pour tes réserves : agrandis l’entrepôt.";
    case "cost":
      return shortText(offer.missing, rates);
  }
}

/** What to do about missing goods: wait, or fetch them. */
export function shortText(missing: Partial<Record<Resource, number>>, rates: Record<Resource, number>): string {
  let wait = 0;
  for (const [r, lack] of Object.entries(missing) as [Resource, number][])
    wait = Math.max(wait, rates[r] > 0 ? (lack / rates[r]) * HOUR : Infinity);
  if (Number.isFinite(wait)) return `Assez de ressources dans ${span(wait)}.`;
  const dry = (Object.keys(missing) as Resource[]).filter((r) => rates[r] <= 0);
  const some = list.format(dry.map((r) => SOME[r]));
  const seller = ISLAND_IDS.find(
    (id) => dry.includes(ISLANDS[id].sells) && !["wood", "gold"].includes(ISLANDS[id].sells),
  );
  return seller
    ? `Il manque ${some} : envoie un navire à ${ISLANDS[seller].name}.`
    : `Il manque ${some} : ta cité n’en gagne pas.`;
}

/** Why a colony cannot be founded or grow, or null. The busy case has its own display. */
export function colonyText(offer: ColonyOffer, rates: Record<Resource, number>, trips: number): string | null {
  switch (offer.refusal) {
    case "max":
      return "La colonie est au niveau maximal.";
    case "trips": {
      const left = COLONY_TRIPS - trips;
      return `Encore ${left} voyage${left > 1 ? "s" : ""} et l’île acceptera tes colons.`;
    }
    case "palace":
      return "Ton palais ne peut pas gouverner une colonie de plus : améliore-le.";
    case "warehouse":
      return "Trop cher pour tes réserves : agrandis l’entrepôt.";
    case "citizens":
      return `Il faut ${SETTLERS} habitants sans travail pour partir.`;
    case "cost":
      return shortText(offer.missing, rates);
    default:
      return null;
  }
}

export const DRILL_TEXT: Record<NonNullable<Drill["refusal"]>, string> = {
  building: "",
  busy: "Une formation est déjà en cours.",
  full: "Plus de place : améliore le bâtiment.",
  citizens: "Il faut des habitants sans travail.",
  cost: "Pas assez de ressources.",
};

type Kind = "share" | "less" | "points";
const PERK_LINES: Partial<Record<keyof Perks, [string, Kind]>> = {
  wood: ["Bois", "share"],
  wine: ["Vin", "share"],
  gold: ["Or", "share"],
  science: ["Science", "share"],
  room: ["Habitants au plus", "share"],
  mood: ["Bonheur", "points"],
  sailTime: ["Durée des voyages", "less"],
  danger: ["Tempêtes", "less"],
  power: ["Force de l’armée", "share"],
  upkeep: ["Soldes", "less"],
  price: ["Échanges", "share"],
  hold: ["Cales", "share"],
};
/** One line per bonus: +12 %, −6 %, +8. */
export const perkLines = (perks: Partial<Perks>): [string, string][] =>
  (Object.entries(perks) as [keyof Perks, number][]).map(([name, value]) => {
    const [label, kind] = PERK_LINES[name] ?? [name, "share"];
    const n = Math.round(Math.abs(value) * (kind === "points" ? 1 : 100));
    return [label, `${value < 0 ? "−" : "+"}${n}${kind === "points" ? "" : " %"}`];
  });
