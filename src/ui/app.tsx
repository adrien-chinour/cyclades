import { useState } from "preact/hooks";
import {
  capacity,
  GOLD_PER_CITIZEN,
  HAPPINESS,
  JOBS,
  marketBonus,
  maxPopulation,
  tavernDemand,
  yieldBonus,
  type Job,
  type Resource,
} from "../data/balance.ts";
import { BUILDINGS, type BuildingKind, type Slot } from "../data/city.ts";
import { clamp } from "../core/math.ts";
import { RESOURCES } from "../game/advance.ts";
import { maxWorkers, offer } from "../game/commands.ts";
import { capOf, economy, HOUR, stockAt, type Economy } from "../game/economy.ts";
import type { GameState } from "../game/state.ts";
import type { Hour } from "../render/light.ts";
import { amount, rate, refusalText, RESOURCE_NAMES, span } from "./format.ts";
import { Icon } from "./icons.tsx";

export type Light = Hour | "auto";

/** What happened while the game was closed. */
export interface Absence {
  lasted: number;
  gains: [Resource, number][];
  citizens: number;
  built: [BuildingKind, number][];
}

export interface UiState {
  game: GameState;
  now: number;
  selected: Slot | null;
  light: Light;
  absence: Absence | null;
  /** The browser refused the last save. */
  unsaved: boolean;
}

export interface UiActions {
  build: (kind: BuildingKind) => void;
  cancel: (index: number) => void;
  assign: (job: Job, count: number) => void;
  setLight: (light: Light) => void;
  select: (kind: BuildingKind | null) => void;
  closeAbsence: () => void;
  restart: () => void;
}

interface Props {
  state: UiState;
  actions: UiActions;
}

const LIGHTS: readonly [Light, string][] = [
  ["auto", "Heure réelle"],
  ["matin", "Matin"],
  ["midi", "Midi"],
  ["couchant", "Couchant"],
  ["nuit", "Nuit"],
];

const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);

export function App({ state, actions }: Props) {
  const e = economy(state.game);
  return (
    <>
      <TopBar state={state} e={e} actions={actions} />
      <div class="side">
        {state.unsaved && (
          <p class="alert" role="alert">
            Le navigateur refuse d’enregistrer : ta partie sera perdue à la fermeture.
          </p>
        )}
        <Queue state={state} actions={actions} />
        {state.selected && (
          <Panel key={state.selected.id} slot={state.selected} state={state} e={e} actions={actions} />
        )}
      </div>
      {state.absence && <Welcome absence={state.absence} actions={actions} />}
    </>
  );
}

function TopBar({ state, e, actions }: Props & { e: Economy }) {
  const { game, now } = state;
  const [menu, setMenu] = useState(false);
  const mood = clamp(Math.round(e.happiness), 0, 100);
  const trend = e.migration > 0 ? "la cité grandit" : e.migration < 0 ? "des habitants partent" : "stable";
  return (
    <header class="bar">
      <h1>Cyclades</h1>
      <ul class="stocks">
        {RESOURCES.map((r) => {
          const stock = stockAt(game, r, now, e);
          const cap = capOf(game, r);
          const full = stock >= cap;
          return (
            <li
              key={r}
              class={full ? "full" : ""}
              title={Number.isFinite(cap) ? `Réserve : ${amount(cap)}` : undefined}
            >
              <Icon name={r} />
              <span>
                <span class="sr">{capital(RESOURCE_NAMES[r])} : </span>
                <b>{amount(stock)}</b>
                <small>{full ? "plein" : rate(e.rates[r])}</small>
              </span>
              {Number.isFinite(cap) && <i style={{ width: `${(stock / cap) * 100}%` }} />}
            </li>
          );
        })}
        <li title="Habitants">
          <Icon name="people" />
          <span>
            <span class="sr">Habitants : </span>
            <b>
              {game.population}/{maxPopulation(game.levels.palace)}
            </b>
            <small>{e.idle} libres</small>
          </span>
        </li>
        <li class={e.migration < 0 ? "bad" : ""} title="Bonheur : la cité grandit à partir de 50">
          <Icon name="joy" />
          <span>
            <span class="sr">Bonheur : </span>
            <b>{mood}</b>
            <small>{trend}</small>
          </span>
        </li>
      </ul>
      <button type="button" class="round" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
        <Icon name="menu" />
      </button>
      {menu && <Menu state={state} actions={actions} />}
    </header>
  );
}

function Menu({ state, actions }: Props) {
  const [sure, setSure] = useState(false);
  return (
    <div class="menu">
      <label>
        Lumière
        <select
          value={state.light}
          onChange={(ev) => {
            actions.setLight(ev.currentTarget.value as Light);
          }}
        >
          {LIGHTS.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
      {sure ? (
        <>
          <p>Ta cité actuelle sera effacée pour toujours.</p>
          <button type="button" class="danger" onClick={actions.restart}>
            Effacer et recommencer
          </button>
          <button type="button" class="plain" onClick={() => setSure(false)}>
            Garder ma cité
          </button>
        </>
      ) : (
        <button type="button" class="plain" onClick={() => setSure(true)}>
          Nouvelle partie
        </button>
      )}
    </div>
  );
}

function Queue({ state, actions }: Props) {
  const { game, now } = state;
  if (!game.queue.length) return null;
  return (
    <ol class="queue" aria-label="Chantiers">
      {game.queue.map((site, i) => {
        const left = i ? site.duration : game.siteEnds - now;
        return (
          <li key={`${site.kind}${site.level}`}>
            <button type="button" class="link" onClick={() => actions.select(site.kind)}>
              {BUILDINGS[site.kind].name} {site.level}
            </button>
            <span class="time">{i ? `ensuite, ${span(left)}` : span(left)}</span>
            <button
              type="button"
              class="cross"
              aria-label={`Annuler ${BUILDINGS[site.kind].name} ${site.level} (remboursé)`}
              title="Annuler, tout est remboursé"
              onClick={() => actions.cancel(i)}
            >
              ×
            </button>
            {i === 0 && <i style={{ width: `${clamp(1 - left / site.duration, 0, 1) * 100}%` }} />}
          </li>
        );
      })}
    </ol>
  );
}

/** What a level brings: one line per effect. */
function effects(kind: BuildingKind, level: number): [string, string][] {
  const job = (Object.keys(JOBS) as Job[]).find((j) => JOBS[j].building === kind);
  if (job)
    return [
      ["Postes", String(JOBS[job].posts(level))],
      ["Par travailleur", `${amount(level ? JOBS[job].perWorker * yieldBonus(level) : 0)}/h`],
    ];
  switch (kind) {
    case "palace":
      return [
        ["Habitants au plus", String(maxPopulation(level))],
        ["Niveau permis ailleurs", String(level)],
      ];
    case "warehouse":
      return [["Réserve de bois et de vin", amount(capacity(level))]];
    case "tavern":
      return [
        ["Bonheur", `+${HAPPINESS.perTavern * level}`],
        ["Vin servi", `${amount(tavernDemand(level))}/h`],
      ];
    case "temple":
      return [["Bonheur", `+${HAPPINESS.perTemple * level}`]];
    case "market":
      return [["Or par habitant libre", `${amount(GOLD_PER_CITIZEN * marketBonus(level))}/h`]];
    default:
      return [];
  }
}

function Panel({ slot, state, e, actions }: Props & { slot: Slot; e: Economy }) {
  const { game, now } = state;
  const kind = slot.kind;
  const close = () => actions.select(null);
  if (!kind)
    return (
      <section class="panel" aria-label="Emplacement libre">
        <PanelHead title="Emplacement libre" close={close} />
        <p>Un terrain gardé pour les bâtiments à venir.</p>
      </section>
    );
  const level = game.levels[kind];
  const next = offer(game, kind, now);
  const job = (Object.keys(JOBS) as Job[]).find((j) => JOBS[j].building === kind);
  const before = effects(kind, next.level - 1);
  const after = effects(kind, next.level);
  const reason = refusalText(next, e.rates);
  const open = next.refusal !== "later" && next.refusal !== "max";
  return (
    <section class="panel" aria-label={BUILDINGS[kind].name}>
      <PanelHead title={BUILDINGS[kind].name} level={level} close={close} />
      <p>{BUILDINGS[kind].role}</p>
      {job && level > 0 && <Workers job={job} game={game} e={e} actions={actions} />}
      {kind === "tavern" && e.served < 1 && (
        <p class="warn">
          Le vin manque : la taverne n’est servie qu’à {Math.round(e.served * 100)} %. Affecte plus d’habitants au
          pressoir.
        </p>
      )}
      {kind === "academy" && <p class="note">Les recherches arriveront plus tard ; la science s’accumule déjà.</p>}
      {open && (
        <>
          <h3>{next.level === 1 ? "Construire" : `Passer au niveau ${next.level}`}</h3>
          <dl>
            {after.map(([name, value], i) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>
                  {next.level > 1 && <span>{before[i][1]} → </span>}
                  <b>{value}</b>
                </dd>
              </div>
            ))}
          </dl>
          <ul class="cost">
            {(Object.entries(next.cost) as [Resource, number][]).map(([r, price]) => (
              <li key={r} class={next.missing[r] ? "lack" : ""}>
                <Icon name={r} />
                <span class="sr">{RESOURCE_NAMES[r]} </span>
                {amount(price)}
              </li>
            ))}
            <li class="clock">{span(next.time * 1000)}</li>
          </ul>
          <button type="button" class="main" disabled={next.refusal !== null} onClick={() => actions.build(kind)}>
            {game.queue.length && !next.refusal ? "Ajouter à la file" : next.level === 1 ? "Construire" : "Améliorer"}
          </button>
        </>
      )}
      {reason && <p class="note">{reason}</p>}
    </section>
  );
}

function PanelHead({ title, level, close }: { title: string; level?: number; close: () => void }) {
  return (
    <div class="head">
      <h2>{title}</h2>
      {level ? <span class="level">niveau {level}</span> : null}
      <button type="button" class="cross" aria-label="Fermer" onClick={close}>
        ×
      </button>
    </div>
  );
}

const JOB_NAMES: Record<Job, string> = { wood: "Bûcherons", wine: "Vignerons", science: "Savants" };

function Workers({ job, game, e, actions }: { job: Job; game: GameState; e: Economy; actions: UiActions }) {
  const count = game.workers[job];
  const posts = JOBS[job].posts(game.levels[JOBS[job].building]);
  const most = maxWorkers(game, job);
  const set = (n: number) => actions.assign(job, clamp(n, 0, most));
  return (
    <div class="workers">
      <label for="workers">
        <b>{JOB_NAMES[job]}</b>
        <span>
          {count} sur {posts} postes, {e.idle} libres
        </span>
      </label>
      <div>
        <button type="button" aria-label="Un de moins" disabled={count <= 0} onClick={() => set(count - 1)}>
          −
        </button>
        <input
          id="workers"
          type="range"
          min={0}
          max={posts}
          value={count}
          onInput={(ev) => {
            const input = ev.currentTarget;
            set(Number(input.value));
            // The thumb stops where the citizens run out.
            input.value = String(Math.min(Number(input.value), most));
          }}
        />
        <button type="button" aria-label="Un de plus" disabled={count >= most} onClick={() => set(count + 1)}>
          +
        </button>
        <button type="button" disabled={count >= most} onClick={() => set(most)}>
          Max
        </button>
      </div>
      {job === "science" && (
        <small>Chaque savant coûte de l’or.{e.paid < 1 && " L’or manque : ils ralentissent."}</small>
      )}
    </div>
  );
}

function Welcome({ absence, actions }: { absence: Absence; actions: UiActions }) {
  return (
    <div class="veil">
      <section class="welcome" role="dialog" aria-label="Pendant ton absence">
        <h2>Pendant ton absence</h2>
        <p>La cité a continué sans toi pendant {span(Math.floor(absence.lasted / 60_000) * 60_000)}.</p>
        <ul>
          {absence.built.map(([kind, level]) => (
            <li key={kind}>
              {BUILDINGS[kind].name} : niveau {level}
            </li>
          ))}
          {absence.gains.map(([r, n]) => (
            <li key={r}>
              <Icon name={r} /> {n > 0 ? "+" : "−"}
              {amount(Math.abs(n))} {RESOURCE_NAMES[r]}
            </li>
          ))}
          {absence.citizens !== 0 && (
            <li>
              <Icon name="people" /> {absence.citizens > 0 ? "+" : "−"}
              {Math.abs(absence.citizens)} habitants
            </li>
          )}
        </ul>
        <button type="button" class="main" onClick={actions.closeAbsence}>
          Voir la cité
        </button>
      </section>
    </div>
  );
}

export const AWAY = HOUR / 12;
