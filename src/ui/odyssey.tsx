import {
  HEADINGS,
  LAST_STOP,
  ODYSSEY_FROM,
  PEDESTALS,
  RELIC_IDS,
  RELICS,
  STOPS,
  type Heading,
} from "../data/odyssey.ts";
import { clamp } from "../core/math.ts";
import { nextLeg, outfit, wayHome } from "../game/commands.ts";
import type { Economy } from "../game/economy.ts";
import { dangerOf } from "../game/odyssey.ts";
import type { Odyssey } from "../game/state.ts";
import type { UiActions, UiState } from "./app.tsx";
import { shortText, span } from "./format.ts";
import { entries, Price, Title, TokenImage } from "./parts.tsx";

interface Props {
  state: UiState;
  actions: UiActions;
  e: Economy;
}

const percent = (n: number): string => `${Math.round(n * 100)} %`;
/** What the ship is doing, for the list of ships. */
export const odysseyText = (trip: Odyssey, now: number): [string, string] =>
  trip.phase === "stop"
    ? [STOPS[trip.last!.place].name, "attend tes ordres"]
    : trip.phase === "home"
      ? ["Retour de la brume", `dans ${span(trip.arrives - now)}`]
      : ["Dans la brume", `escale ${trip.stops + 1} dans ${span(trip.arrives - now)}`];

/** The mist on the map: leave, choose the next leg, come home. */
export function MistPanel({ state, e, actions }: Props) {
  const { game } = state;
  const open = game.levels.palace >= ODYSSEY_FROM;
  return (
    <section class="panel box mist" aria-label="La brume">
      <Title text="La brume" close={() => actions.chooseIsland(null)} />
      <div class="body">
        {!open && (
          <>
            <p>Les marins contournent cette mer. Une cité assez puissante, elle, y enverrait un navire.</p>
            <p class="note">Il te faut un palais de niveau {ODYSSEY_FROM}.</p>
          </>
        )}
        {open &&
          (game.odyssey ? (
            <Trip trip={game.odyssey} state={state} e={e} actions={actions} />
          ) : (
            <Leave state={state} e={e} actions={actions} />
          ))}
        {(open || game.relics.length > 0) && <Relics state={state} actions={actions} />}
      </div>
    </section>
  );
}

function Leave({ state, e, actions }: Props) {
  const { game, now } = state;
  const { cost, missing, refusal } = outfit(game, now);
  return (
    <>
      <p>
        Un navire part d’escale en escale. À chacune, tu décides : rentrer avec le butin, ou continuer. Il attend tes
        ordres aussi longtemps qu’il le faut.
      </p>
      <h3>Vivres pour l’équipage</h3>
      <div class="cost">
        <Price cost={cost} missing={missing} />
        <span class="time">{span(nextLeg(game))}</span>
      </div>
      {refusal === "ships" && <p class="reason">Tous tes navires sont en mer.</p>}
      {refusal === "cost" && <p class="reason">{shortText(missing, e.rates)}</p>}
      <button type="button" class="act main" disabled={refusal !== null} onClick={actions.setOut}>
        Entrer dans la brume
      </button>
    </>
  );
}

function Trip({ trip, state, actions }: Props & { trip: Odyssey }) {
  const { game, now } = state;
  const last = trip.last;
  const left = trip.arrives - now;
  const loot = entries(trip.loot).filter(([, n]) => n > 0);
  const waiting = trip.phase === "stop";
  return (
    <>
      <ol class="stops" aria-label={`${trip.stops} escales sur ${LAST_STOP}`}>
        {Array.from({ length: LAST_STOP }, (_, i) => (
          <li key={i} class={i < trip.stops ? "got" : i === trip.stops && trip.phase === "out" ? "next" : ""} />
        ))}
      </ol>
      {!waiting && (
        <div class="batch">
          <span>
            {trip.phase === "home" ? "Le navire rentre" : `Vers l’escale ${trip.stops + 1}`}, {span(left)}
          </span>
          <i style={{ transform: `scaleX(${clamp(1 - left / (trip.arrives - trip.leaves), 0, 1)})` }} />
        </div>
      )}
      {waiting && last && (
        <>
          <h3>{STOPS[last.place].name}</h3>
          {last.storm ? (
            <p class="warn">
              La tempête a rattrapé le navire.{" "}
              {entries(last.lost).length
                ? "Une partie du butin est passée par-dessus bord."
                : "La cale était vide : plus de peur que de mal."}
            </p>
          ) : (
            <p>{STOPS[last.place].text}</p>
          )}
          {!last.storm && (
            <div class="booty">
              <span>Trouvé</span>
              <Price cost={last.found} />
            </div>
          )}
          {last.storm && entries(last.lost).length > 0 && (
            <div class="booty">
              <span>Perdu</span>
              <Price cost={last.lost} />
            </div>
          )}
          {last.relic && (
            <p class="relic-found">
              <TokenImage name={last.relic} />
              <span>
                <b>{RELICS[last.relic].name}</b>
                <small>Une relique ! {RELICS[last.relic].effect}</small>
              </span>
            </p>
          )}
        </>
      )}
      {(loot.length > 0 || trip.relics.length > 0) && (
        <div class="cost">
          <span>
            Dans la cale
            <Price cost={Object.fromEntries(loot)} />
          </span>
          <span class="held">
            {trip.relics.map((id) => (
              <TokenImage key={id} name={id} />
            ))}
          </span>
        </div>
      )}
      {waiting && (
        <div class="headings">
          {trip.stops < LAST_STOP ? (
            (Object.keys(HEADINGS) as Heading[]).map((id) => (
              <button key={id} type="button" class="plain" onClick={() => actions.steerOdyssey(id)}>
                <b>{HEADINGS[id].name}</b>
                <small>
                  Tempête {percent(dangerOf(game, id, trip.stops + 1))} · relique {percent(HEADINGS[id].relic)} ·{" "}
                  {id === "wild" ? "gros butin" : "butin"} · {span(nextLeg(game))}
                </small>
              </button>
            ))
          ) : (
            <p class="note">La mer s’arrête ici. Personne n’est jamais allé plus loin.</p>
          )}
          <button type="button" class="act" onClick={() => actions.steerOdyssey(null)}>
            <span>
              Rentrer avec le butin
              <small>{span(wayHome(game))}, sans danger</small>
            </span>
          </button>
          {trip.stops < LAST_STOP && (
            <p class="hint">Une tempête emporte la moitié des biens, jamais le navire ni les reliques.</p>
          )}
        </div>
      )}
    </>
  );
}

/** The collection. Three relics stand on the square and act; the others wait. */
function Relics({ state, actions }: Omit<Props, "e">) {
  const { relics, shown } = state.game;
  if (!relics.length)
    return (
      <section class="colony">
        <h3>Reliques</h3>
        <p>La brume en garde {RELIC_IDS.length}. Exposées sur l’agora, elles servent toute la cité.</p>
      </section>
    );
  return (
    <section class="colony" aria-label="Reliques">
      <h3>
        Reliques{" "}
        <small>
          {relics.length} sur {RELIC_IDS.length}
        </small>
      </h3>
      <p>
        {shown.length} sur {PEDESTALS} exposées sur l’agora. Seules celles-là agissent.
      </p>
      <ul class="relics">
        {relics.map((id) => {
          const on = shown.includes(id);
          return (
            <li key={id}>
              <button
                type="button"
                class="plain"
                aria-pressed={on}
                disabled={!on && shown.length >= PEDESTALS}
                onClick={() => actions.exhibit(id)}
              >
                <TokenImage name={id} />
                <span>
                  {RELICS[id].name}
                  <small>{RELICS[id].effect}</small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
