import { useEffect, useState } from "preact/hooks";
import { ageAt, AGES, GOD_IDS, GODS, type GodId } from "../data/ages.ts";
import { honourRefusal } from "../game/commands.ts";
import type { UiActions, UiState } from "./app.tsx";
import { TokenImage } from "./parts.tsx";

interface Props {
  state: UiState;
  actions: UiActions;
}

/** A new age begins: what it changes, once. */
export function NewAge({ state, actions }: Props) {
  useEffect(() => document.querySelector<HTMLElement>(".age .main")?.focus(), []);
  const age = AGES[ageAt(state.game.levels.palace) - 1];
  return (
    <div class="veil">
      <section class="welcome age box" role="dialog" aria-modal="true" aria-label={age.name}>
        <div class="body">
          <h2>{age.name}</h2>
          <p>{age.text}</p>
          <ul>
            {age.opens.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <button type="button" class="act main" onClick={actions.greetAge}>
            Continuer
          </button>
        </div>
      </section>
    </div>
  );
}

/** In the temple: the god of the city, or the choice of one. */
export function Patron({ state, actions }: Props) {
  const { game } = state;
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<GodId | null>(null);
  const refusal = honourRefusal(game);
  if (refusal === "age")
    return <p class="note">À l’Âge de la Cité (palais {AGES[1].palace}), tu choisiras ici un dieu protecteur.</p>;
  const god = game.god && GODS[game.god];
  const choosing = !refusal && (open || !god);
  const later = AGES[ageAt(game.levels.palace)];
  return (
    <section class="colony patron" aria-label="Dieu protecteur">
      <h3>Dieu protecteur</h3>
      {god && !choosing && (
        <p class="relic-found">
          <TokenImage name={game.god!} />
          <span>
            <b>{god.name}</b>
            <small>{god.gift}</small>
            <small class="price-paid">{god.price}</small>
          </span>
        </p>
      )}
      {god && refusal === "wait" && later && <p>Tu pourras en changer à l’{later.name}.</p>}
      {god && !refusal && !open && (
        <button type="button" class="plain wide" onClick={() => setOpen(true)}>
          Changer de dieu
        </button>
      )}
      {choosing && (
        <>
          <p>Il donne d’une main et prend de l’autre. Ton choix vaut jusqu’au prochain âge.</p>
          <ul class="relics">
            {GOD_IDS.filter((id) => id !== game.god).map((id) => (
              <li key={id}>
                <button type="button" class="plain" aria-pressed={pick === id} onClick={() => setPick(id)}>
                  <TokenImage name={id} />
                  <span>
                    {GODS[id].name}, {GODS[id].domain}
                    <small>{GODS[id].gift}</small>
                    <small class="price-paid">{GODS[id].price}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            class="act main"
            disabled={!pick}
            onClick={() => {
              actions.honour(pick!);
              setOpen(false);
              setPick(null);
            }}
          >
            {pick ? `Honorer ${GODS[pick].name}` : "Choisis un dieu"}
          </button>
        </>
      )}
    </section>
  );
}
