import type { Cost } from "./balance.ts";
import type { BuildingKind } from "./city.ts";

/** Units, pirates and raids. Lairs are fought turn by turn (tactics.ts); raids are settled by numbers. */

export type Unit = "hoplite" | "archer" | "rider" | "trireme";
export type Army = Record<Unit, number>;
export const NO_ARMY: Army = { hoplite: 0, archer: 0, rider: 0, trireme: 0 };

export interface UnitInfo {
  name: string;
  plural: string;
  role: string;
  building: Extract<BuildingKind, "barracks" | "shipyard">;
  cost: Cost;
  /** Citizens who leave the city for each unit. */
  crew: number;
  /** Seconds of training. */
  time: number;
  /** Gold per hour. */
  upkeep: number;
}

export const UNITS: Record<Unit, UnitInfo> = {
  hoplite: {
    name: "Hoplite",
    plural: "Hoplites",
    role: "Tient la ligne. Fort contre les cavaliers.",
    building: "barracks",
    cost: { wood: 40, gold: 10 },
    crew: 1,
    time: 40,
    upkeep: 2,
  },
  archer: {
    name: "Archer",
    plural: "Archers",
    role: "Tire à trois cases. Fort contre les hoplites.",
    building: "barracks",
    cost: { wood: 30, gold: 15, sulphur: 4 },
    crew: 1,
    time: 50,
    upkeep: 2,
  },
  rider: {
    name: "Cavalier",
    plural: "Cavaliers",
    role: "Va loin et vite. Fort contre les archers.",
    building: "barracks",
    cost: { wood: 40, wine: 15, gold: 25 },
    crew: 1,
    time: 60,
    upkeep: 3,
  },
  trireme: {
    name: "Trière",
    plural: "Trières",
    role: "Force navale 20. Transporte huit soldats.",
    building: "shipyard",
    cost: { wood: 300, gold: 60, sulphur: 15 },
    crew: 2,
    time: 240,
    upkeep: 8,
  },
};
export const UNIT_IDS = Object.keys(UNITS) as Unit[];

export const SEATS = 8;
const SEA_POWER = 20;

/** Most units a building can keep, those in training and at sea included. */
export const garrison = (building: UnitInfo["building"], level: number): number =>
  level * (building === "barracks" ? 10 : 2);
export const trainingSpeed = (level: number): number => 1 + 0.1 * Math.max(0, level - 1);

export interface Force {
  land: number;
  sea: number;
}

/** Every soldier counts the same in the defence of the city. */
const SOLDIER = 12;
export const soldiersIn = (army: Army): number => army.hoplite + army.archer + army.rider;
export const forceOf = (army: Army): Force => ({ land: soldiersIn(army) * SOLDIER, sea: army.trireme * SEA_POWER });

/** Citizens take up arms when the city is attacked. */
export const militia = (population: number): number => Math.floor(population * 0.15);
/** Defence added by each level of the barracks. */
export const WALLS = 0.04;

/** Pirates come once the city is worth it. */
export const RAID_FROM = 5;
/** Hours between the order that wakes the pirates and their attack: at least, and up to this much more. */
export const RAID_DELAY = [3, 2] as const;
export const raidForce = (level: number): Force => ({ land: 60 * 1.35 ** (level - 1), sea: 20 * 1.32 ** (level - 1) });
/** Share of wood, wine and gold lost to a successful raid. */
export const RAID_SHARE = 0.12;
export const raidPrize = (level: number): Cost => ({
  gold: Math.round(80 * 1.45 ** (level - 1)),
  sulphur: Math.round(10 * 1.35 ** (level - 1)),
});

export const LAIR_MAX = 15;
/** Minutes to the lair, one way. */
export const LAIR_MINUTES = 5;
/** Ships that guard a lair: they keep part of the army at sea on the first turn. */
export const lairFleet = (level: number): number => 15 * 1.28 ** (level - 1);
/** Share of the fallen who are only wounded, and go home with the others. */
export const HEALED = 0.5;
export const lairLoot = (level: number): Cost => ({
  gold: Math.round(150 * 1.5 ** (level - 1)),
  marble: Math.round(30 * 1.45 ** (level - 1)),
  crystal: Math.round(15 * 1.45 ** (level - 1)),
});

export interface Outcome {
  won: boolean;
  /** Land forces that really met. */
  attack: number;
  defence: number;
  /** Share of each side's units lost. */
  attackerLoss: number;
  defenderLoss: number;
}

/**
 * First the sea: the attacker lands in proportion to how well its ships match the defender's. Then the land: the
 * stronger side wins, and the closer the battle, the more it costs.
 */
export function battle(attacker: Force, defender: Force): Outcome {
  const landing = defender.sea > 0 ? Math.min(1, Math.max(0.3, attacker.sea / defender.sea)) : 1;
  const attack = attacker.land * landing;
  const defence = defender.land;
  const won = attack > defence;
  const close = won ? defence / attack : attack / Math.max(1, defence);
  const price = 0.35 * close ** 2;
  return { won, attack, defence, attackerLoss: won ? price : 0.55, defenderLoss: won ? 0.4 : price };
}
