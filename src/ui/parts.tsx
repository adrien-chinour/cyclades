import type { Cost, Resource } from "../data/balance.ts";
import type { Portraits, Token } from "../render/portraits.ts";
import { amount, RESOURCE_NAMES } from "./format.ts";

/** Pieces shared by the screens. */

/** Set by main.tsx before the first render. */
export let portraits: Portraits;
export function usePortraits(value: Portraits): void {
  portraits = value;
}

export const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);
export const entries = (cost: Partial<Record<Resource, number>>) => Object.entries(cost) as [Resource, number][];

export const scaleCost = (cost: Cost, by: number): Cost =>
  Object.fromEntries(entries(cost).map(([r, n]) => [r, Math.round(n * by)]));

export function TokenImage({ name }: { name: Token }) {
  return <img class="token" src={portraits.token(name)} alt="" draggable={false} />;
}

export function Price({
  cost,
  missing = {},
}: {
  cost: Partial<Record<Resource, number>>;
  missing?: Partial<Record<Resource, number>>;
}) {
  return (
    <ul class="price">
      {entries(cost).map(([r, n]) => (
        <li key={r} class={missing[r] ? "lack" : ""} title={capital(RESOURCE_NAMES[r])}>
          <TokenImage name={r} />
          <span class="sr">{RESOURCE_NAMES[r]} </span>
          {amount(n)}
        </li>
      ))}
    </ul>
  );
}

export function Title({ text, level, close }: { text: string; level?: number; close?: () => void }) {
  return (
    <div class="title">
      <h2>{text}</h2>
      {level ? <span class="level">niveau {level}</span> : null}
      {close && (
        <button type="button" class="cross" aria-label="Fermer" onClick={close}>
          ×
        </button>
      )}
    </div>
  );
}
