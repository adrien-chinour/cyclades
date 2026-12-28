import { ISLAND_IDS, type IslandId } from "../data/archipelago.ts";
import type { Cost, Job, Resource } from "../data/balance.ts";
import { SLOTS, type BuildingKind, type PlotId, type Slot, type UniqueKind } from "../data/city.ts";
import type { GodId } from "../data/ages.ts";
import type { Branch } from "../data/research.ts";
import type { Heading, RelicId } from "../data/odyssey.ts";
import type { HeritageId } from "../data/sites.ts";
import type { SequelId, VisitId } from "../data/visitors.ts";
import type { Battle } from "./tactics.ts";
import { NO_ARMY, type Army, type Unit } from "../data/war.ts";

export interface Site {
  kind: BuildingKind;
  /** Level reached once built. */
  level: number;
  /** Milliseconds of work. */
  duration: number;
  /** Given back in full when the site is cancelled. */
  paid: Cost;
}

export interface Voyage {
  island: IslandId;
  leaves: number;
  returns: number;
  resource: Resource;
  amount: number;
}

export interface Colony {
  /** 0: no colony. */
  level: number;
  /** When the next level is ready, or 0. */
  ends: number;
}

export interface Batch {
  unit: Unit;
  count: number;
  starts: number;
  ends: number;
}

/** Our ships on their way to the pirates' lair, or back. */
export interface Expedition {
  army: Army;
  level: number;
  leaves: number;
  strikes: number;
  returns: number;
  /** The battle under way at the lair, waiting for orders. */
  battle: Battle | null;
  /** Known once the battle is over. */
  fought: boolean;
  loot: Cost;
}

export interface Report {
  at: number;
  kind: "raid" | "lair";
  level: number;
  won: boolean;
  /** Land forces that met; at a lair, soldiers. */
  ours: number;
  theirs: number;
  lost: Army;
  /** What we gained, or what the pirates took. */
  goods: Cost;
}

/** What the last leg of an odyssey brought. */
export interface Landfall {
  /** Index in STOPS. */
  place: number;
  storm: boolean;
  found: Cost;
  lost: Cost;
  relic: RelicId | null;
}

/** One ship in the mist. At a stop it waits for orders, for as long as it takes. */
export interface Odyssey {
  phase: "out" | "stop" | "home";
  heading: Heading;
  /** Stops reached. */
  stops: number;
  /** Hold of the ship when it left. */
  hold: number;
  /** Current leg. */
  leaves: number;
  arrives: number;
  loot: Cost;
  relics: RelicId[];
  last: Landfall | null;
}

/** A city left behind, which still sends its tribute. */
export interface Elder {
  /** Index in SITES. */
  site: number;
  population: number;
  heritage: HeritageId;
}

/**
 * The whole game. Stocks and growth are only written down at `at`, the last time their rates changed; in between
 * they follow a straight line, read with `stockAt`. That is what makes a long absence exact.
 */
export interface GameState {
  /** Epoch milliseconds of the last change of rates. */
  at: number;
  stocks: Record<Resource, number>;
  /** Whole citizens. */
  population: number;
  /** Progress to the next arrival (up to 1) or departure (down to -1). */
  growth: number;
  workers: Record<Job, number>;
  levels: Record<BuildingKind, number>;
  /** The first site is at work, the others wait. */
  queue: Site[];
  /** When the first site ends. */
  siteEnds: number;
  /** Discoveries made in each branch. */
  research: Record<Branch, number>;
  /** Ships at sea, each with what it brings back. */
  voyages: Voyage[];
  /** Voyages completed with each island. */
  trips: Record<IslandId, number>;
  /** Objectives already rewarded. */
  goals: number;
  colonies: Record<IslandId, Colony>;
  /** Units at home. */
  army: Army;
  /** One batch at most per building. */
  training: Batch[];
  expedition: Expedition | null;
  /** Next raid, or 0: the pirates only come back after an order, so a long absence costs one raid at most. */
  raidAt: number;
  raidLevel: number;
  /** Raids pushed back, and strength of the pirates' next lair. */
  repelled: number;
  lair: number;
  /** Battles fought: the seed of their luck. */
  battles: number;
  /** Newest first. */
  reports: Report[];
  odyssey: Odyssey | null;
  /** Odysseys begun: the seed of what they meet. */
  odysseys: number;
  /** Relics brought home, then the few shown in the city: only those act. */
  relics: RelicId[];
  shown: RelicId[];
  /** Last age the player was told about, from 1. */
  age: number;
  god: GodId | null;
  /** Age at which the god was chosen: the next change waits for another one. */
  godAge: number;
  /** What stands on each free plot, or is about to. */
  plots: Record<PlotId, UniqueKind | null>;
  /** Who waits in the bay for an answer. */
  visitor: VisitId | null;
  /** When the next one comes, or 0. */
  nextVisit: number;
  /** Visitors received so far: who comes next. */
  visits: number;
  /** What past answers will bring. */
  later: { id: SequelId; at: number }[];
  /** What the sea thinks of the city. */
  renown: number;
  /** The colossus: finished stages, goods brought for the next one, and when its work ends, or 0. */
  wonder: { stage: number; given: Cost; ends: number };
  /** Island of the city: index in SITES. */
  site: number;
  /** Cities founded before this one, oldest first, each with what it handed down. */
  lineage: Elder[];
}

/** Building of a slot: its own, or the one chosen for the plot. */
export const kindOn = (plots: GameState["plots"], slot: Slot): BuildingKind | null =>
  slot.kind ?? plots[slot.id as PlotId] ?? null;
export const slotOf = (plots: GameState["plots"], kind: BuildingKind): Slot | null =>
  SLOTS.find((slot) => kindOn(plots, slot) === kind) ?? null;

/** The map has room for the last three. */
export const eldersOnMap = (s: GameState): Elder[] => s.lineage.slice(-3);

export function newGame(now: number): GameState {
  return {
    at: now,
    stocks: { wood: 250, wine: 0, gold: 50, science: 0, marble: 0, crystal: 0, sulphur: 0 },
    population: 24,
    growth: 0,
    workers: { wood: 12, wine: 0, science: 0 },
    levels: {
      palace: 1,
      sawmill: 1,
      warehouse: 0,
      winepress: 0,
      tavern: 0,
      market: 0,
      temple: 0,
      academy: 0,
      harbor: 0,
      shipyard: 0,
      barracks: 0,
      lighthouse: 0,
      theatre: 0,
      gardens: 0,
      oracle: 0,
      arsenal: 0,
      exchange: 0,
    },
    queue: [],
    siteEnds: 0,
    research: { economy: 0, city: 0, knowledge: 0, sea: 0, war: 0 },
    voyages: [],
    trips: { syros: 0, delos: 0, naxos: 0, milos: 0, thera: 0, kea: 0 },
    goals: 0,
    colonies: Object.fromEntries(ISLAND_IDS.map((id) => [id, { level: 0, ends: 0 }])) as Record<IslandId, Colony>,
    army: { ...NO_ARMY },
    training: [],
    expedition: null,
    raidAt: 0,
    raidLevel: 0,
    repelled: 0,
    lair: 1,
    battles: 0,
    reports: [],
    odyssey: null,
    odysseys: 0,
    relics: [],
    shown: [],
    age: 1,
    god: null,
    godAge: 0,
    plots: { "free-east": null, "free-west": null, "free-hill": null },
    visitor: null,
    nextVisit: 0,
    visits: 0,
    later: [],
    renown: 0,
    wonder: { stage: 0, given: {}, ends: 0 },
    site: 0,
    lineage: [],
  };
}
