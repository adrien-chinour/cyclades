import { useEffect, useState } from "preact/hooks";
import {
  capacity,
  GOLD_PER_CITIZEN,
  HAPPINESS,
  JOBS,
  marketBonus,
  maxPopulation,
  tavernDemand,
  tierOf,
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
import type { Portraits, Token } from "../render/portraits.ts";
import { amount, rate, refusalText, RESOURCE_NAMES, span } from "./format.ts";
import { play, setSound, soundOn } from "./sound.ts";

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
  /** Sites finished under the eyes of the player, newest last. */
  news: { id: number; kind: BuildingKind; level: number }[];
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

/** Set by main.tsx before the first render. */
let portraits: Portraits;
export function usePortraits(value: Portraits): void {
  portraits = value;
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
      <Frieze state={state} e={e} actions={actions} />
      <Queue state={state} actions={actions} />
      <div class="news" role="status">
        {state.news.map(({ id, kind, level }) => (
          <p key={id} class="sign">
            {BUILDINGS[kind].name}, niveau {level}
          </p>
        ))}
      </div>
      {state.unsaved && (
        <p class="alert" role="alert">
          Le navigateur refuse d’enregistrer : ta partie sera perdue à la fermeture.
        </p>
      )}
      {state.selected && <Panel key={state.selected.id} slot={state.selected} state={state} e={e} actions={actions} />}
      {state.absence && <Welcome absence={state.absence} actions={actions} />}
    </>
  );
}

function TokenImage({ name }: { name: Token }) {
  return <img class="token" src={portraits.token(name)} alt="" draggable={false} />;
}

/** Marble frieze along the top: the stocks in their carved niches. */
function Frieze({ state, e, actions }: Props & { e: Economy }) {
  const { game, now } = state;
  const [menu, setMenu] = useState(false);
  const mood = clamp(Math.round(e.happiness), 0, 100);
  const trend = e.migration > 0 ? "grandit" : e.migration < 0 ? "des départs" : "stable";
  return (
    <header class="frieze">
      <h1>Cyclades</h1>
      <ul class="stocks">
        {RESOURCES.map((r) => {
          const stock = stockAt(game, r, now, e);
          const cap = capOf(game, r);
          const full = stock >= cap;
          return (
            <li
              key={r}
              data-stock={r}
              class={full ? "full" : ""}
              title={Number.isFinite(cap) ? `Réserve : ${amount(cap)}` : undefined}
            >
              <TokenImage name={r} />
              <span>
                <span class="sr">{capital(RESOURCE_NAMES[r])} : </span>
                <b>{amount(stock)}</b>
                <small>{full ? "réserve pleine" : rate(e.rates[r])}</small>
              </span>
              {Number.isFinite(cap) && <i style={{ transform: `scaleX(${stock / cap})` }} />}
            </li>
          );
        })}
        <li title="Habitants">
          <TokenImage name="people" />
          <span>
            <span class="sr">Habitants : </span>
            <b>
              {game.population}/{maxPopulation(game.levels.palace)}
            </b>
            <small>{e.idle} libres</small>
          </span>
        </li>
        <li class={e.migration < 0 ? "bad" : ""} title="Bonheur : la cité grandit à partir de 50">
          <TokenImage name="joy" />
          <span>
            <span class="sr">Bonheur : </span>
            <b>{mood}</b>
            <small>{trend}</small>
          </span>
        </li>
      </ul>
      <button type="button" class="knob" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 7.5h14M5 12h14M5 16.5h14" />
        </svg>
      </button>
      {menu && <Menu state={state} actions={actions} />}
    </header>
  );
}

function Menu({ state, actions }: Props) {
  const [sure, setSure] = useState(false);
  const [sound, setLocal] = useState(soundOn());
  return (
    <div class="menu slab">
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
      <label class="check">
        <input
          type="checkbox"
          checked={sound}
          onChange={(ev) => {
            setSound(ev.currentTarget.checked);
            setLocal(ev.currentTarget.checked);
            play("tap");
          }}
        />
        Sons
      </label>
      {sure ? (
        <>
          <p>Ta cité actuelle sera effacée pour toujours.</p>
          <button type="button" class="board red" onClick={actions.restart}>
            Effacer et recommencer
          </button>
          <button type="button" class="board bare" onClick={() => setSure(false)}>
            Garder ma cité
          </button>
        </>
      ) : (
        <button type="button" class="board bare" onClick={() => setSure(true)}>
          Nouvelle partie
        </button>
      )}
    </div>
  );
}

/** Building sites as bronze medallions; the rim fills up as the work goes. */
function Queue({ state, actions }: Props) {
  const { game, now } = state;
  if (!game.queue.length) return null;
  return (
    <ol class="queue" aria-label="Chantiers">
      {game.queue.map((site, i) => {
        const left = i ? site.duration : game.siteEnds - now;
        const name = `${BUILDINGS[site.kind].name} ${site.level}`;
        const done = i ? 0 : clamp(1 - left / site.duration, 0, 1);
        return (
          <li key={`${site.kind}${site.level}`} class={i ? "waiting" : ""}>
            <button
              type="button"
              class="medal"
              style={{ "--done": `${done * 360}deg` }}
              aria-label={`Voir ${name}`}
              onClick={() => actions.select(site.kind)}
            >
              <img src={portraits.building(site.kind, tierOf(site.level))} alt="" draggable={false} />
            </button>
            <span class="sign">
              <b>{name}</b>
              <span class="time">{i ? `ensuite, ${span(left)}` : span(left)}</span>
            </span>
            <button
              type="button"
              class="cross"
              aria-label={`Annuler ${name} (remboursé)`}
              title="Annuler, tout est remboursé"
              onClick={() => actions.cancel(i)}
            >
              ×
            </button>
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

/** First level of the next look, or null when the building has its last one. */
const nextLook = (level: number): number | null => (level < 1 ? 1 : level < 5 ? 5 : level < 10 ? 10 : null);

function Panel({ slot, state, e, actions }: Props & { slot: Slot; e: Economy }) {
  const { game, now } = state;
  const kind = slot.kind;
  const close = () => actions.select(null);
  if (!kind)
    return (
      <section class="panel slab" aria-label="Emplacement libre">
        <Lintel title="Emplacement libre" close={close} />
        <div class="body">
          <p>Un terrain gardé pour les bâtiments à venir.</p>
        </div>
      </section>
    );
  const level = game.levels[kind];
  const next = offer(game, kind, now);
  const job = (Object.keys(JOBS) as Job[]).find((j) => JOBS[j].building === kind);
  const before = effects(kind, next.level - 1);
  const after = effects(kind, next.level);
  const reason = refusalText(next, e.rates);
  const open = next.refusal !== "later" && next.refusal !== "max";
  const look = next.refusal === "later" ? null : nextLook(level);
  return (
    <section class="panel slab" aria-label={BUILDINGS[kind].name}>
      <Lintel title={BUILDINGS[kind].name} level={level} close={close} />
      <figure class={level ? "" : "plan"}>
        <img src={portraits.building(kind, tierOf(Math.max(1, level)))} alt="" draggable={false} />
        {level > 0 && look && (
          <figcaption>
            <img src={portraits.building(kind, tierOf(look))} alt="" draggable={false} />
            Niveau {look}
          </figcaption>
        )}
      </figure>
      <div class="body">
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
            <h3>{next.level === 1 ? "À la construction" : `Au niveau ${next.level}`}</h3>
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
                  <TokenImage name={r} />
                  <span class="sr">{RESOURCE_NAMES[r]} </span>
                  {amount(price)}
                </li>
              ))}
              <li class="clock">{span(next.time * 1000)}</li>
            </ul>
            {reason && <p class="reason">{reason}</p>}
            <button
              type="button"
              class="main board red"
              disabled={next.refusal !== null}
              onClick={() => actions.build(kind)}
            >
              {game.queue.length && !next.refusal ? "Ajouter à la file" : next.level === 1 ? "Construire" : "Améliorer"}
            </button>
          </>
        )}
        {reason && !open && <p class="note">{reason}</p>}
      </div>
    </section>
  );
}

/** Painted board nailed over a slab: its title. */
function Lintel({ title, level, close }: { title: string; level?: number; close?: () => void }) {
  return (
    <div class="lintel">
      <h2>{title}</h2>
      {level ? (
        <span class="coin">
          <span class="sr">niveau </span>
          {level}
        </span>
      ) : null}
      {close && (
        <button type="button" class="cross" aria-label="Fermer" onClick={close}>
          ×
        </button>
      )}
    </div>
  );
}

const JOB_NAMES: Record<Job, string> = { wood: "Bûcherons", wine: "Vignerons", science: "Savants" };

function Workers({ job, game, e, actions }: { job: Job; game: GameState; e: Economy; actions: UiActions }) {
  const count = game.workers[job];
  const posts = JOBS[job].posts(game.levels[JOBS[job].building]);
  const most = maxWorkers(game, job);
  const set = (n: number) => {
    const wanted = clamp(n, 0, most);
    if (wanted === count) return;
    play("tick");
    actions.assign(job, wanted);
  };
  return (
    <div class="workers">
      <label for="workers">
        <b>{JOB_NAMES[job]}</b>
        <span>
          {count} sur {posts} postes, {e.idle} libres
        </span>
      </label>
      <div>
        <button
          type="button"
          class="stone"
          aria-label="Un de moins"
          disabled={count <= 0}
          onClick={() => set(count - 1)}
        >
          −
        </button>
        <input
          id="workers"
          type="range"
          min={0}
          max={posts}
          value={count}
          style={{ "--fill": `${(count / posts) * 100}%` }}
          onInput={(ev) => {
            const input = ev.currentTarget;
            set(Number(input.value));
            // The thumb stops where the citizens run out.
            input.value = String(Math.min(Number(input.value), most));
          }}
        />
        <button
          type="button"
          class="stone"
          aria-label="Un de plus"
          disabled={count >= most}
          onClick={() => set(count + 1)}
        >
          +
        </button>
        <button type="button" class="stone" disabled={count >= most} onClick={() => set(most)}>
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
  // Keyboard players land on the only thing to do.
  useEffect(() => document.querySelector<HTMLElement>(".welcome .main")?.focus(), []);
  return (
    <div class="veil">
      <section class="welcome slab" role="dialog" aria-modal="true" aria-label="Pendant ton absence">
        <Lintel title="Pendant ton absence" />
        <div class="body">
          <p>La cité a continué sans toi pendant {span(Math.floor(absence.lasted / 60_000) * 60_000)}.</p>
          {absence.built.length > 0 && (
            <ul class="built">
              {absence.built.map(([kind, level]) => (
                <li key={kind}>
                  <img src={portraits.building(kind, tierOf(level))} alt="" />
                  <span>
                    {BUILDINGS[kind].name} : niveau {level}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <ul class="gains">
            {absence.gains.map(([r, n]) => (
              <li key={r}>
                <TokenImage name={r} /> {n > 0 ? "+" : "−"}
                {amount(Math.abs(n))} {RESOURCE_NAMES[r]}
              </li>
            ))}
            {absence.citizens !== 0 && (
              <li>
                <TokenImage name="people" /> {absence.citizens > 0 ? "+" : "−"}
                {Math.abs(absence.citizens)} habitants
              </li>
            )}
          </ul>
          <button type="button" class="main board red" onClick={actions.closeAbsence}>
            Voir la cité
          </button>
        </div>
      </section>
    </div>
  );
}

export const AWAY = HOUR / 12;
