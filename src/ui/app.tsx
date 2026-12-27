import { BUILDINGS, SHOWCASE, type CitySize, type Slot, type Tier } from "../data/city.ts";
import type { Hour } from "../render/light.ts";
import type { Tiers } from "../render/view.ts";

export interface UiState {
  hour: Hour;
  size: CitySize;
  tiers: Tiers;
  selected: Slot | null;
}

export interface UiActions {
  setHour: (hour: Hour) => void;
  setSize: (size: CitySize) => void;
  setTier: (slot: Slot, tier: Tier) => void;
  close: () => void;
}

const HOURS: readonly [Hour, string][] = [
  ["matin", "Matin"],
  ["midi", "Midi"],
  ["couchant", "Couchant"],
  ["nuit", "Nuit"],
];
const SIZES = (Object.keys(SHOWCASE) as CitySize[]).map((k) => [k, SHOWCASE[k].label] as const);
const TIERS: readonly [Tier, string][] = [
  [0, "Libre"],
  [1, "I"],
  [2, "II"],
  [3, "III"],
];

function Segments<T extends string | number>(props: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T | null;
  onPick: (value: T) => void;
}) {
  return (
    <div class="seg" role="group" aria-label={props.label}>
      {props.options.map(([value, text]) => (
        <button key={value} type="button" aria-pressed={value === props.value} onClick={() => props.onPick(value)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export const slotName = (slot: Slot): string => (slot.kind ? BUILDINGS[slot.kind].name : "Emplacement libre");

export function App({ state, actions }: { state: UiState; actions: UiActions }) {
  const slot = state.selected;
  return (
    <>
      <header class="title">
        <h1>Cyclades</h1>
        <p>Maquette de style : la cité ne se joue pas encore</p>
      </header>
      <div class="dock">
        <Segments label="Taille de la cité" options={SIZES} value={state.size} onPick={actions.setSize} />
        <Segments label="Heure du jour" options={HOURS} value={state.hour} onPick={actions.setHour} />
      </div>
      {slot && (
        <section class="panel" aria-label={slotName(slot)}>
          <h2>{slotName(slot)}</h2>
          <button type="button" class="close" aria-label="Fermer" onClick={actions.close}>
            ×
          </button>
          <p>{slot.kind ? BUILDINGS[slot.kind].role : "Un nouveau bâtiment pourra s’élever ici."}</p>
          {slot.kind && (
            <Segments
              label="Palier du bâtiment"
              options={TIERS}
              value={state.tiers[slot.kind]}
              onPick={(tier) => actions.setTier(slot, tier)}
            />
          )}
        </section>
      )}
    </>
  );
}
