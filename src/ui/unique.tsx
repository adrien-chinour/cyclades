import { useState } from "preact/hooks";
import { tierOf } from "../data/balance.ts";
import { BUILDINGS, type PlotId, type UniqueKind } from "../data/city.ts";
import { UNIQUE_FROM, UNIQUE_IDS, UNIQUE_MAX, UNIQUES } from "../data/unique.ts";
import { offer, rubble } from "../game/commands.ts";
import type { Economy } from "../game/economy.ts";
import { slotOf } from "../game/state.ts";
import type { UiActions, UiState } from "./app.tsx";
import { perkLines, refusalText, span } from "./format.ts";
import { portraits, Price, Title } from "./parts.tsx";

interface Props {
  state: UiState;
  actions: UiActions;
}

/** A free plot: which of the remaining unique buildings goes there. */
export function PlotPanel({ plot, state, e, actions }: Props & { plot: PlotId; e: Economy }) {
  const { game, now } = state;
  const [pick, setPick] = useState<UniqueKind | null>(null);
  const close = () => actions.select(null);
  if (game.levels.palace < UNIQUE_FROM)
    return (
      <section class="panel box" aria-label="Terrain libre">
        <Title text="Terrain libre" close={close} />
        <div class="body">
          <p>Un terrain gardé pour un bâtiment unique.</p>
          <p class="note">Il te faut un palais de niveau {UNIQUE_FROM}.</p>
        </div>
      </section>
    );
  const next = pick && offer(game, pick, now);
  const reason = next && refusalText(next, e.rates);
  return (
    <section class="panel box" aria-label="Terrain libre">
      <Title text="Terrain libre" close={close} />
      <div class="body">
        <p>Trois terrains, six bâtiments. Ceux que tu choisis donnent son caractère à la cité.</p>
        <ul class="uniques">
          {UNIQUE_IDS.filter((kind) => !slotOf(game.plots, kind)).map((kind) => (
            <li key={kind}>
              <button type="button" class="plain" aria-pressed={pick === kind} onClick={() => setPick(kind)}>
                <img src={portraits.building(kind, tierOf(kind, UNIQUE_MAX))} alt="" draggable={false} />
                <b>{BUILDINGS[kind].name}</b>
                <small>{UNIQUES[kind].effect}</small>
              </button>
            </li>
          ))}
        </ul>
        {pick && next && (
          <>
            <h3>{BUILDINGS[pick].name}</h3>
            <p>{BUILDINGS[pick].role}</p>
            <dl>
              {perkLines(UNIQUES[pick].perks).map(([name, value]) => (
                <div key={name}>
                  <dt>{name}, par niveau</dt>
                  <dd>
                    <b>{value}</b>
                  </dd>
                </div>
              ))}
            </dl>
            <div class="cost">
              <Price cost={next.cost} missing={next.missing} />
              <span class="time">{span(next.time * 1000)}</span>
            </div>
            {reason && <p class="reason">{reason}</p>}
            <button
              type="button"
              class="act main"
              disabled={next.refusal !== null}
              onClick={() => actions.build(pick, plot)}
            >
              Construire ici
            </button>
          </>
        )}
      </div>
    </section>
  );
}

/** Pulls the building down, after a second look. */
export function Raze({ kind, state, actions }: Props & { kind: UniqueKind }) {
  const [sure, setSure] = useState(false);
  if (state.game.queue.some((q) => q.kind === kind)) return null;
  if (!sure)
    return (
      <button type="button" class="plain wide" onClick={() => setSure(true)}>
        Démolir
      </button>
    );
  return (
    <section class="colony">
      <p>Le terrain sera libre pour un autre bâtiment. Tu récupères la moitié du prix :</p>
      <Price cost={rubble(state.game, kind)} />
      <button type="button" class="act wide" onClick={() => actions.raze(kind)}>
        Démolir pour de bon
      </button>
      <button type="button" class="plain wide" onClick={() => setSure(false)}>
        Garder
      </button>
    </section>
  );
}
