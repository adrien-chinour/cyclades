import { useEffect, useState } from "preact/hooks";
import { DOWRY, HERITAGE_IDS, HERITAGES, SITES, tribute, type HeritageId } from "../data/sites.ts";
import type { Elder, GameState } from "../game/state.ts";
import type { UiActions, UiState } from "./app.tsx";
import { amount } from "./format.ts";
import { portraits, Price, Title } from "./parts.tsx";

const hourly = (palace: number) =>
  Object.fromEntries(Object.entries(tribute(palace)).map(([r, n]) => [r, Math.round(n)]));

/** The wonder is finished: choose another island, and what the city hands down. */
export function Founding({ state, actions }: { state: UiState; actions: UiActions }) {
  const { game } = state;
  const [site, setSite] = useState<number | null>(null);
  const [heritage, setHeritage] = useState<HeritageId | null>(null);
  const [sure, setSure] = useState(false);
  useEffect(() => document.querySelector<HTMLElement>(".founding .cross")?.focus(), []);
  const ready = site !== null && heritage !== null;
  return (
    <div class="veil">
      <section class="founding box" role="dialog" aria-modal="true" aria-label="Fonder une nouvelle cité">
        <Title text="Fonder une nouvelle cité" close={actions.closeFounding} />
        <div class="body">
          <p>
            Tes navires partent vers une autre île. {SITES[game.site].name} reste sur la carte et envoie un tribut, pour
            toujours. Tu repars d’un palais de niveau 1.
          </p>
          <h3>L’île</h3>
          <ul class="sites">
            {SITES.map((_, i) => i)
              .filter((i) => i && i !== game.site)
              .map((i) => (
                <li key={i}>
                  <button type="button" class="plain" aria-pressed={site === i} onClick={() => setSite(i)}>
                    <img src={portraits.site(i)} alt="" draggable={false} />
                    <b>{SITES[i].name}</b>
                    <small>{SITES[i].gift}</small>
                    <small class="price-paid">{SITES[i].price}</small>
                  </button>
                </li>
              ))}
          </ul>
          {site !== null && <p>{SITES[site].about}</p>}
          <h3>L’héritage</h3>
          <ul class="heirs">
            {HERITAGE_IDS.map((id) => (
              <li key={id}>
                <button type="button" class="plain" aria-pressed={heritage === id} onClick={() => setHeritage(id)}>
                  <b>{HERITAGES[id].name}</b>
                  <small>{HERITAGES[id].effect}</small>
                </button>
              </li>
            ))}
          </ul>
          <p class="note">
            Tu gardes tes reliques, ton renom et les héritages passés. Bâtiments, découvertes, colonies et armée restent
            à {SITES[game.site].name}.
          </p>
          <div class="booty">
            <span>À bord</span>
            <Price cost={DOWRY} />
          </div>
          {sure && ready ? (
            <>
              <p class="warn">Une fois parti, on ne revient plus gouverner {SITES[game.site].name}.</p>
              <button type="button" class="act main" onClick={() => actions.refound(site, heritage)}>
                Prendre la mer vers {SITES[site].name}
              </button>
              <button type="button" class="plain wide" onClick={() => setSure(false)}>
                Rester encore un peu
              </button>
            </>
          ) : (
            <button type="button" class="act main" disabled={!ready} onClick={() => setSure(true)}>
              {ready ? "Préparer le départ" : "Choisis une île et un héritage"}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

const Handed = ({ elder }: { elder: Elder }) => (
  <>
    {amount(elder.population)} habitants, {HERITAGES[elder.heritage].name.toLowerCase()}
  </>
);

/** An older city on the map. */
export function ElderPanel({ elder, state, actions }: { elder: Elder; state: UiState; actions: UiActions }) {
  const { name } = SITES[elder.site];
  return (
    <section class="panel box" aria-label={name}>
      <Title text={name} close={() => actions.chooseIsland(null)} />
      <figure>
        <img src={portraits.site(elder.site)} alt="" draggable={false} />
      </figure>
      <div class="body">
        <p>Ta cité d’avant. Le Colosse y veille toujours sur le port.</p>
        <dl>
          <div>
            <dt>Habitants au départ</dt>
            <dd>
              <b>{amount(elder.population)}</b>
            </dd>
          </div>
          <div>
            <dt>Héritage</dt>
            <dd>
              <b>{HERITAGES[elder.heritage].name}</b>
            </dd>
          </div>
        </dl>
        <div class="booty">
          <span>Tribut par heure</span>
          <Price cost={hourly(state.game.levels.palace)} />
        </div>
        <p class="note">Il grandit avec ton palais.</p>
      </div>
    </section>
  );
}

/** In the palace: the cities founded before this one. */
export function Lineage({ game }: { game: GameState }) {
  if (!game.lineage.length) return null;
  return (
    <section class="colony" aria-label="Lignée">
      <h3>
        Lignée{" "}
        <small>
          {SITES[game.site].name} est ta {game.lineage.length + 1}ᵉ cité
        </small>
      </h3>
      <ul class="lineage">
        {game.lineage.map((elder, i) => (
          <li key={i}>
            <img src={portraits.site(elder.site)} alt="" draggable={false} />
            <span>
              <b>{SITES[elder.site].name}</b>
              <small>
                <Handed elder={elder} />
              </small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
