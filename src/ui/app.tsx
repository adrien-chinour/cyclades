import { useEffect, useState } from "preact/hooks";
import { ISLANDS, type IslandId } from "../data/archipelago.ts";
import {
  capacity,
  GOLD_PER_CITIZEN,
  HAPPINESS,
  JOBS,
  looks,
  marketBonus,
  RESOURCES,
  tavernDemand,
  tierOf,
  yieldBonus,
  type Cost,
  type Job,
  type Resource,
} from "../data/balance.ts";
import { BUILDINGS, type BuildingKind, type PlotId, type Slot, type UniqueKind } from "../data/city.ts";
import { BRANCH_IDS, BRANCHES, TECH_COST, type Branch } from "../data/research.ts";
import { colonySlots, colonyYield, corruption, SETTLERS } from "../data/colonies.ts";
import { garrison, trainingSpeed, UNIT_IDS, UNITS, WALLS, type Army, type Unit } from "../data/war.ts";
import { clamp } from "../core/math.ts";
import { colonyOffer, deal, fleet, holdOf, maxWorkers, offer, shipsOut } from "../game/commands.ts";
import { capOf, colonyCount, corruptionOf, economy, HOUR, roomFor, stockAt, type Economy } from "../game/economy.ts";
import { GOALS } from "../game/goals.ts";
import { perksFor } from "../game/perks.ts";
import { scaled } from "../game/perks.ts";
import { eldersOnMap, kindOn, type GameState, type Report } from "../game/state.ts";
import { isUnique, UNIQUES } from "../data/unique.ts";
import { PlotPanel, Raze } from "./unique.tsx";
import type { Hour } from "../render/light.ts";
import type { Heading, RelicId } from "../data/odyssey.ts";
import { ageAt, AGES, type GodId } from "../data/ages.ts";
import { NewAge, Patron } from "./ages.tsx";
import { STAGES, WONDER_SLOT } from "../data/wonder.ts";
import { isElder, type Place } from "../render/archipelago.ts";
import type { HeritageId } from "../data/sites.ts";
import { ElderPanel, Founding, Lineage } from "./lineage.tsx";
import { WonderPanel } from "./wonder.tsx";
import { Audience, Caller, type Talk } from "./visitor.tsx";
import { MistPanel, odysseyText } from "./odyssey.tsx";
import { Ashore, ArmyScreen, ReportLine, Threat, Trainer } from "./army.tsx";
import { capital, portraits, Price, Title, TokenImage } from "./parts.tsx";
import { formatCode } from "../save/cloud.ts";
import type { CloudDoc } from "../save/protocol.ts";
import type { CloudStatus, CloudView } from "../save/sync.ts";
import { amount, perkLines, colonyText, rate, refusalText, RESOURCE_NAMES, span } from "./format.ts";
import { motion, setMotion, type Motion } from "./motion.ts";
import { play, setSound, soundOn } from "./sound.ts";
import { News } from "./news.tsx";
import { VERSION } from "../data/version.ts";

export type Light = Hour | "auto";
export type Screen = "city" | "archipelago" | "army" | "research";

/** What happened while the game was closed. */
export interface Absence {
  lasted: number;
  gains: [Resource, number][];
  citizens: number;
  built: [BuildingKind, number][];
  /** Ships that came back. */
  landed: number;
  /** Colonies founded or grown. */
  colonies: [IslandId, number][];
  reports: Report[];
  /** The ship in the mist reached a stop, or came home. */
  odyssey: "stop" | "home" | null;
  /** Stage of the wonder that was finished, or 0. */
  wonder: number;
}

export interface UiState {
  game: GameState;
  now: number;
  screen: Screen;
  selected: Slot | null;
  island: Exclude<Place, "home" | "lair"> | null;
  light: Light;
  absence: Absence | null;
  /** What just happened under the eyes of the player, newest last. */
  news: { id: number; text: string }[];
  /** Choosing where the next city goes. */
  founding: boolean;
  /** The visitor being received. */
  talk: Talk | null;
  /** The browser refused the last save. */
  unsaved: boolean;
  cloud: CloudView;
}

export interface UiActions {
  build: (kind: BuildingKind, plot?: PlotId) => void;
  raze: (kind: UniqueKind) => void;
  /** Opens the first plot without a building. */
  selectPlot: () => void;
  cancel: (index: number) => void;
  assign: (job: Job, count: number) => void;
  learn: (branch: Branch) => void;
  sail: (island: IslandId, gives: Resource, amount: number) => void;
  settle: (island: IslandId) => void;
  train: (unit: Unit, count: number) => void;
  attack: (army: Army) => void;
  /** Opens the battle that waits at the lair, or leaves it to the officers. */
  command: () => void;
  delegate: () => void;
  claim: () => void;
  honour: (god: GodId) => void;
  greetAge: () => void;
  openFounding: () => void;
  closeFounding: () => void;
  refound: (site: number, heritage: HeritageId) => void;
  offerWonder: (goods: Cost) => void;
  selectWonder: () => void;
  /** Opens the audience, answers, and closes it. */
  receive: () => void;
  answer: (index: number) => void;
  dismiss: () => void;
  setOut: () => void;
  steerOdyssey: (heading: Heading | null) => void;
  exhibit: (relic: RelicId) => void;
  go: (screen: Screen) => void;
  setLight: (light: Light) => void;
  select: (kind: BuildingKind | null) => void;
  chooseIsland: (island: Place | null) => void;
  /** Asks for a code to continue on another device. */
  cloudLink: () => void;
  /** Takes the city of a code; returns what went wrong, or null. */
  cloudClaim: (code: string) => Promise<string | null>;
  cloudChoose: (keep: "local" | "remote") => void;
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

export function App({ state, actions }: Props) {
  const e = economy(state.game);
  const { screen, selected, island } = state;
  return (
    <>
      <Bar state={state} e={e} />
      <div class="side">
        {(screen === "city" || screen === "archipelago") && (
          <>
            <GoalCard state={state} actions={actions} />
            <Caller state={state} actions={actions} />
            <Ashore state={state} actions={actions} />
            <Threat state={state} e={e} actions={actions} />
          </>
        )}
        {screen === "city" && <Queue state={state} actions={actions} />}
        {screen === "archipelago" && <Fleet state={state} actions={actions} />}
      </div>
      <Dock state={state} actions={actions} />
      <div class="news" role="status">
        {state.news.map(({ id, text }) => (
          <p key={id}>{text}</p>
        ))}
      </div>
      {state.unsaved && (
        <p class="alert" role="alert">
          Le navigateur refuse d’enregistrer : ta partie sera perdue à la fermeture.
        </p>
      )}
      {screen === "city" && selected?.id === WONDER_SLOT.id && <WonderPanel state={state} actions={actions} />}
      {screen === "city" && selected && selected.id !== WONDER_SLOT.id && (
        <Panel key={selected.id} slot={selected} state={state} e={e} actions={actions} />
      )}
      {screen === "archipelago" && island === "mist" && <MistPanel state={state} e={e} actions={actions} />}
      {screen === "archipelago" && island && isElder(island) && (
        <ElderPanel elder={eldersOnMap(state.game)[Number(island.at(-1))]} state={state} actions={actions} />
      )}
      {screen === "archipelago" && island && island !== "mist" && !isElder(island) && (
        <IslandPanel key={island} id={island} state={state} e={e} actions={actions} />
      )}
      {screen === "army" && <ArmyScreen state={state} e={e} actions={actions} />}
      {screen === "research" && <Research state={state} e={e} actions={actions} />}
      {state.absence && !state.cloud.conflict && <Welcome absence={state.absence} actions={actions} />}
      {!state.absence && !state.cloud.conflict && ageAt(state.game.levels.palace) > state.game.age && (
        <NewAge state={state} actions={actions} />
      )}
      {state.founding && !state.absence && !state.cloud.conflict && <Founding state={state} actions={actions} />}
      {state.talk && !state.absence && !state.cloud.conflict && ageAt(state.game.levels.palace) <= state.game.age && (
        <Audience talk={state.talk} state={state} e={e} actions={actions} />
      )}
      {state.cloud.conflict && <Choice state={state} remote={state.cloud.conflict.doc} actions={actions} />}
    </>
  );
}

/** Goods from other islands only show once they matter. */
const known = (game: GameState, r: Resource): boolean =>
  !["marble", "crystal", "sulphur"].includes(r) || game.levels.harbor > 0 || game.stocks[r] > 0;

function Bar({ state, e }: { state: UiState; e: Economy }) {
  const { game, now } = state;
  const mood = clamp(Math.round(e.happiness), 0, 100);
  const trend = e.migration > 0 ? "grandit" : e.migration < 0 ? "départs" : "stable";
  return (
    <header class="bar">
      <ul class="stocks">
        {RESOURCES.filter((r) => known(game, r)).map((r) => {
          const stock = stockAt(game, r, now, e);
          const cap = capOf(game, r);
          const full = stock >= cap;
          const limited = Number.isFinite(cap);
          return (
            <li
              key={r}
              data-stock={r}
              class={full ? "full" : e.rates[r] < 0 ? "bad" : ""}
              title={`${capital(RESOURCE_NAMES[r])}${limited ? `, réserve de ${amount(cap)}` : ""}`}
            >
              <TokenImage name={r} />
              <span>
                <span class="sr">{capital(RESOURCE_NAMES[r])} : </span>
                <b>{amount(stock)}</b>
                <small>{full ? "plein" : e.rates[r] ? rate(e.rates[r]) : limited ? `/ ${amount(cap)}` : "0/h"}</small>
              </span>
              {limited && <i style={{ transform: `scaleX(${Math.min(1, stock / cap)})` }} />}
            </li>
          );
        })}
        <li title="Habitants">
          <TokenImage name="people" />
          <span>
            <span class="sr">Habitants : </span>
            <b>
              {game.population}/{roomFor(game)}
            </b>
            <small>{e.idle} libres</small>
          </span>
        </li>
        <li class={e.migration < 0 ? "bad" : ""} title="Bonheur : la cité grandit au-dessus de 50">
          <TokenImage name="joy" />
          <span>
            <span class="sr">Bonheur : </span>
            <b>{mood}</b>
            <small>{trend}</small>
          </span>
        </li>
      </ul>
    </header>
  );
}

const ICONS = {
  city: "M3 9.5 12 4l9 5.5M4 20h16M6 12v5.5M10 12v5.5M14 12v5.5M18 12v5.5M4 9.5h16",
  archipelago:
    "M12 3v12M12 4c4 1.5 6 5 6 9h-6M12 6c-2.5 1.5-4 4-4.5 7H12M3.5 16.5h17c-1 2.5-3 4-5 4h-7c-2 0-4-1.5-5-4Z",
  army: "M12 3.5c3 1.7 5 2.2 7.5 2.3 0 7-2 11.5-7.5 14.7C6.500 17.300 4.500 12.800 4.500 5.800 7 5.700 9 5.200 12 3.500ZM12 7.500v9M8.500 11h7",
  research:
    "M7 4h11v13M7 4a2 2 0 0 0-2 2v2h4M7 4a2 2 0 0 1 2 2v11.5a2.5 2.5 0 0 0 2.5 2.5H18a2.5 2.5 0 0 0 2.5-2.5V17h-9M12 8.5h3.5M12 12h3.5",
  menu: "M5 7h14M5 12h14M5 17h14",
} as const;

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

const affordable = (game: GameState, branch: Branch, science: number): boolean =>
  game.research[branch] < BRANCHES[branch].techs.length && science >= TECH_COST[game.research[branch]];

/** Way around the game: the four screens and the menu. */
function Dock({ state, actions }: Props) {
  const { game, now, screen } = state;
  const [menu, setMenu] = useState(false);
  const [backup, setBackup] = useState(false);
  const [news, setNews] = useState(false);
  const science = stockAt(game, "science", now);
  const waiting: Record<Screen, number> = {
    city: game.visitor && screen !== "city" ? 1 : 0,
    archipelago: Math.max(0, fleet(game) - shipsOut(game)) + (game.odyssey?.phase === "stop" ? 1 : 0),
    army: game.expedition?.battle ? 1 : 0,
    research: BRANCH_IDS.filter((b) => affordable(game, b, science)).length,
  };
  const names: [Screen, string, string][] = [
    ["city", "Cité", "visiteur au port"],
    ["archipelago", "Archipel", "navires prêts"],
    ["army", "Armée", "bataille à mener"],
    ["research", "Recherche", "découvertes possibles"],
  ];
  return (
    <nav class="dock" aria-label="Écrans">
      {names.map(([id, name, what]) => (
        <button
          key={id}
          type="button"
          aria-current={screen === id ? "page" : undefined}
          onClick={() => {
            setMenu(false);
            actions.go(id);
          }}
        >
          <Icon name={id} />
          {name}
          {waiting[id] > 0 && (
            <em title={`${waiting[id]} ${what}`}>
              {waiting[id]}
              <span class="sr"> {what}</span>
            </em>
          )}
        </button>
      ))}
      <button type="button" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
        <Icon name="menu" />
        <span>Menu</span>
      </button>
      {menu && (
        <Menu
          state={state}
          actions={actions}
          openBackup={() => {
            setMenu(false);
            setBackup(true);
          }}
          openNews={() => {
            setMenu(false);
            setNews(true);
          }}
        />
      )}
      {backup && <Backup state={state} actions={actions} close={() => setBackup(false)} />}
      {news && <News close={() => setNews(false)} />}
    </nav>
  );
}

const MOTIONS: readonly [Motion, string][] = [
  ["full", "Toutes"],
  ["soft", "La cité seulement"],
  ["none", "Aucune"],
];

function Menu({ state, actions, openBackup, openNews }: Props & { openBackup: () => void; openNews: () => void }) {
  const [sure, setSure] = useState(false);
  const [sound, setLocal] = useState(soundOn());
  const [move, setMove] = useState(motion());
  return (
    <div class="menu box">
      <label>
        Lumière
        <select value={state.light} onChange={(ev) => actions.setLight(ev.currentTarget.value as Light)}>
          {LIGHTS.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
      <label>
        Animations
        <select
          value={move}
          onChange={(ev) => {
            const value = ev.currentTarget.value as Motion;
            setMotion(value);
            setMove(value);
          }}
        >
          {MOTIONS.map(([value, text]) => (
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
      <button type="button" class="plain" onClick={openBackup}>
        Sauvegarde
      </button>
      <button type="button" class="plain" onClick={openNews}>
        Nouveautés{VERSION === "dev" ? "" : ` · ${VERSION}`}
      </button>
      {sure ? (
        <>
          <p>
            {state.cloud.recovery
              ? `Ta cité actuelle quittera cet appareil. Seul son code de secours la rendra : ${formatCode(state.cloud.recovery)}`
              : "Ta cité actuelle sera effacée pour toujours."}
          </p>
          <button type="button" class="act" onClick={actions.restart}>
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

const CLOUD_TEXT: Record<CloudStatus, string> = {
  none: "Ta cité sera enregistrée en ligne dès ton premier ordre.",
  idle: "Ta cité est enregistrée en ligne.",
  syncing: "Envoi en cours…",
  offline: "Serveur injoignable. Ta cité est gardée ici, l’envoi reprendra tout seul.",
  conflict: "Deux versions de ta cité existent : choisis celle à garder.",
  outdated: "Ta cité vient d’une version plus récente du jeu : recharge la page.",
};

/** The online save: state, code for another device, recovery code, and the way back in. */
function Backup({ state, actions, close }: Props & { close: () => void }) {
  const { cloud, now } = state;
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(false);
  useEffect(() => document.querySelector<HTMLElement>(".backup .cross")?.focus(), []);
  const link = cloud.link && cloud.link.expiresAt > now ? cloud.link : null;
  const claim = async (ev: Event) => {
    ev.preventDefault();
    setWait(true);
    const problem = await actions.cloudClaim(code);
    setWait(false);
    setError(problem);
    if (!problem) close();
  };
  return (
    <div
      class="veil"
      onKeyDown={(ev) => {
        if (ev.key !== "Escape") return;
        ev.stopPropagation();
        close();
      }}
    >
      <section class="backup box" role="dialog" aria-modal="true" aria-label="Sauvegarde">
        <Title text="Sauvegarde" close={close} />
        <div class="body">
          <p role="status">{CLOUD_TEXT[cloud.status]}</p>
          {(cloud.recovery || cloud.status !== "none") && (
            <>
              <h3>Continuer sur un autre appareil</h3>
              {link ? (
                <>
                  <output class="code">{formatCode(link.code)}</output>
                  <p>
                    Saisis ce code sur l’autre appareil. Il sert une fois et expire dans {span(link.expiresAt - now)}.
                  </p>
                </>
              ) : (
                <button type="button" class="plain wide" onClick={actions.cloudLink}>
                  Obtenir un code
                </button>
              )}
            </>
          )}
          {cloud.recovery && (
            <>
              <h3>Code de secours</h3>
              <output class="code small">{formatCode(cloud.recovery)}</output>
              <p>Note-le : il rend ta cité si ce navigateur est vidé. Ne le donne à personne.</p>
            </>
          )}
          <h3>J’ai un code</h3>
          <form onSubmit={(ev) => void claim(ev)}>
            <input
              type="text"
              value={code}
              aria-label="Code"
              autocomplete="off"
              autocapitalize="characters"
              spellcheck={false}
              onInput={(ev) => setCode(ev.currentTarget.value)}
            />
            <button type="submit" class="act" disabled={wait || code.replace(/[^0-9a-z]/gi, "").length < 8}>
              Reprendre
            </button>
          </form>
          <p class={error ? "warn" : ""} role={error ? "alert" : undefined}>
            {error ?? "La cité du code remplacera celle de cet appareil."}
          </p>
        </div>
      </section>
    </div>
  );
}

/** Commands were given on two devices: the player keeps one of the two cities. */
function Choice({ state, remote, actions }: Props & { remote: CloudDoc }) {
  useEffect(() => document.querySelector<HTMLElement>(".choices .act")?.focus(), []);
  const line = (s: GameState): string => `Palais niveau ${s.levels.palace}, ${s.population} habitants`;
  return (
    <div class="veil">
      <section class="choices box" role="dialog" aria-modal="true" aria-label="Deux versions de ta cité">
        <Title text="Deux versions de ta cité" />
        <div class="body">
          <p>Tu as joué sur deux appareils sans connexion entre eux. Laquelle veux-tu garder ?</p>
          <button type="button" class="act wide" onClick={() => actions.cloudChoose("local")}>
            <span>
              Celle de cet appareil
              <small>{line(state.game)}</small>
            </span>
          </button>
          <button type="button" class="plain wide" onClick={() => actions.cloudChoose("remote")}>
            <span>
              Celle en ligne, vue il y a{" "}
              {span(Math.max(60_000, Math.floor((state.now - remote.savedAt) / 60_000) * 60_000))}
              <small>{line(remote.state as GameState)}</small>
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}

/** The current objective, its progress and its reward. */
function GoalCard({ state, actions }: Props) {
  const goal = GOALS[state.game.goals];
  if (!goal) return null;
  const now = Math.min(goal.target, goal.now(state.game));
  const done = now >= goal.target;
  const { where } = goal;
  return (
    <section class={`goal box ${done ? "done" : ""}`} aria-label="Objectif">
      <button
        type="button"
        class="aim"
        onClick={() =>
          where === "mist"
            ? (actions.go("archipelago"), actions.chooseIsland("mist"))
            : where === "research" || where === "archipelago" || where === "army"
              ? actions.go(where)
              : where === "plot"
                ? actions.selectPlot()
                : where === "visitor"
                  ? actions.receive()
                  : where === "wonder"
                    ? actions.selectWonder()
                    : actions.select(where)
        }
      >
        <small class="age-name">{AGES[ageAt(state.game.levels.palace) - 1].name}</small>
        <b>{goal.text}</b>
        <span class="hint">{done ? "Objectif atteint !" : goal.hint}</span>
      </button>
      {!done && goal.target > 1 && (
        <div class="gauge" role="img" aria-label={`${now} sur ${goal.target}`}>
          <i style={{ transform: `scaleX(${now / goal.target})` }} />
          <span>
            {now}/{goal.target}
          </span>
        </div>
      )}
      <div class="reward">
        <Price cost={goal.reward} />
        {done && (
          <button type="button" class="act" onClick={actions.claim}>
            Récupérer
          </button>
        )}
      </div>
    </section>
  );
}

function Queue({ state, actions }: Props) {
  const { game, now } = state;
  if (!game.queue.length) return null;
  return (
    <ol class="queue" aria-label="Chantiers">
      {game.queue.map((site, i) => {
        const left = i ? site.duration : game.siteEnds - now;
        const name = `${BUILDINGS[site.kind].name} ${site.level}`;
        return (
          <li key={`${site.kind}${site.level}`} class="box">
            <button type="button" class="row" onClick={() => actions.select(site.kind)}>
              <img src={portraits.building(site.kind, tierOf(site.kind, site.level))} alt="" draggable={false} />
              <span>
                <b>{name}</b>
                <small>{i ? `ensuite, ${span(left)}` : span(left)}</small>
              </span>
            </button>
            <button
              type="button"
              class="cross"
              aria-label={`Annuler ${name} (remboursé)`}
              title="Annuler, tout est remboursé"
              onClick={() => actions.cancel(i)}
            >
              ×
            </button>
            {i === 0 && <i style={{ transform: `scaleX(${clamp(1 - left / site.duration, 0, 1)})` }} />}
          </li>
        );
      })}
    </ol>
  );
}

function Fleet({ state, actions }: Props) {
  const { game, now } = state;
  const { expedition } = game;
  const ships = fleet(game);
  if (!ships)
    return (
      <section class="fleet box">
        <p>Construis le port pour envoyer tes navires vers les autres îles.</p>
        <button type="button" class="plain" onClick={() => actions.select("harbor")}>
          Voir le port
        </button>
      </section>
    );
  return (
    <section class="fleet box" aria-label="Navires">
      <h3>
        Navires{" "}
        <small>
          {Math.max(0, ships - shipsOut(game))} à quai sur {ships}
        </small>
      </h3>
      <ol>
        {game.voyages
          .toSorted((a, b) => a.returns - b.returns)
          .map((v) => (
            <li key={`${v.leaves}${v.returns}${v.island}`}>
              <button type="button" class="row" onClick={() => actions.chooseIsland(v.island)}>
                <TokenImage name={v.resource} />
                <span>
                  <b>{ISLANDS[v.island].name}</b>
                  <small>
                    +{amount(v.amount)} {RESOURCE_NAMES[v.resource]} dans {span(v.returns - now)}
                  </small>
                </span>
              </button>
              <i style={{ transform: `scaleX(${clamp((now - v.leaves) / (v.returns - v.leaves), 0, 1)})` }} />
            </li>
          ))}
        {game.odyssey && (
          <li>
            <button type="button" class="row" onClick={() => actions.chooseIsland("mist")}>
              <TokenImage name="astrolabe" />
              <span>
                <b>{odysseyText(game.odyssey, now)[0]}</b>
                <small>{odysseyText(game.odyssey, now)[1]}</small>
              </span>
            </button>
            {game.odyssey.phase !== "stop" && (
              <i
                style={{
                  transform: `scaleX(${clamp((now - game.odyssey.leaves) / (game.odyssey.arrives - game.odyssey.leaves), 0, 1)})`,
                }}
              />
            )}
          </li>
        )}
        {expedition && (
          <li>
            <button type="button" class="row" onClick={() => actions.go("army")}>
              <TokenImage name="trireme" />
              <span>
                <b>
                  {expedition.battle
                    ? `Devant le repaire ${expedition.level}`
                    : expedition.fought
                      ? "Retour de l’expédition"
                      : `Vers le repaire ${expedition.level}`}
                </b>
                <small>
                  {expedition.battle
                    ? "La bataille attend tes ordres"
                    : `dans ${span((expedition.fought ? expedition.returns : expedition.strikes) - now)}`}
                </small>
              </span>
            </button>
            <i
              style={{
                transform: `scaleX(${expedition.battle ? 0.5 : clamp((now - expedition.leaves) / (expedition.returns - expedition.leaves), 0, 1)})`,
              }}
            />
          </li>
        )}
      </ol>
    </section>
  );
}

/** What a level brings: one line per effect. */
function effects(game: GameState, kind: BuildingKind, level: number): [string, string][] {
  const perks = perksFor(game);
  const then: GameState = { ...game, levels: { ...game.levels, [kind]: level } };
  const job = (Object.keys(JOBS) as Job[]).find((j) => JOBS[j].building === kind);
  if (job)
    return [
      ["Postes", String(JOBS[job].posts(level))],
      ["Par travailleur", `${amount(level ? JOBS[job].perWorker * yieldBonus(level) * perks[job] : 0)}/h`],
    ];
  switch (kind) {
    case "palace":
      return [
        ["Habitants au plus", String(roomFor(game, level))],
        ["Niveau permis ailleurs", String(level)],
        ["Colonies au plus", String(colonySlots(level))],
        ...(colonyCount(game) ? [["Corruption", `${Math.round(corruptionOf(then) * 100)} %`] as [string, string]] : []),
      ];
    case "warehouse":
      return [["Réserve de chaque bien", amount(capacity(level))]];
    case "tavern":
      return [
        ["Bonheur", `+${HAPPINESS.perTavern * level}`],
        ["Vin servi", `${amount(tavernDemand(level))}/h`],
      ];
    case "temple":
      return [["Bonheur", `+${HAPPINESS.perTemple * level}`]];
    case "market":
      return [["Or par habitant libre", `${amount(GOLD_PER_CITIZEN * marketBonus(level) * perks.gold)}/h`]];
    case "barracks":
      return [
        ["Soldats au plus", String(garrison(kind, level))],
        ["Défense de la cité", `+${Math.round(WALLS * level * 100)} %`],
        ["Formation", `×${trainingSpeed(level).toLocaleString("fr-FR")}`],
      ];
    case "shipyard":
      return [
        ["Trières au plus", String(garrison(kind, level))],
        ["Formation", `×${trainingSpeed(level).toLocaleString("fr-FR")}`],
      ];
    case "harbor":
      return [
        ["Navires", String(fleet(then))],
        ["Cale de chacun", amount(holdOf(then))],
      ];
    default:
      return isUnique(kind) ? perkLines(scaled(UNIQUES[kind].perks, level)) : [];
  }
}

/** First level of the next look, or null when the building has its last one. */
const nextLook = (kind: BuildingKind, level: number): number | null => looks(kind).find((l) => l > level) ?? null;

function Panel({ slot, state, e, actions }: Props & { slot: Slot; e: Economy }) {
  const { game, now } = state;
  const kind = kindOn(game.plots, slot);
  const close = () => actions.select(null);
  if (!kind) return <PlotPanel plot={slot.id as PlotId} state={state} e={e} actions={actions} />;
  const level = game.levels[kind];
  const next = offer(game, kind, now);
  const job = (Object.keys(JOBS) as Job[]).find((j) => JOBS[j].building === kind);
  const before = effects(game, kind, next.level - 1);
  const after = effects(game, kind, next.level);
  const reason = refusalText(next, e.rates);
  const open = next.refusal !== "max";
  const look = nextLook(kind, level);
  const abroad = next.refusal === "cost" && (["marble", "crystal", "sulphur"] as const).some((r) => next.missing[r]);
  return (
    <section class="panel box" aria-label={BUILDINGS[kind].name}>
      <Title text={BUILDINGS[kind].name} level={level} close={close} />
      <figure class={level ? "" : "plan"}>
        <img src={portraits.building(kind, tierOf(kind, Math.max(1, level)))} alt="" draggable={false} />
        {level > 0 && look && (
          <figcaption>
            <img src={portraits.building(kind, tierOf(kind, look))} alt="" draggable={false} />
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
        {(kind === "barracks" || kind === "shipyard") && level > 0 && (
          <>
            {UNIT_IDS.filter((u) => UNITS[u].building === kind).map((u) => (
              <Trainer key={u} unit={u} state={state} actions={actions} />
            ))}
            <button type="button" class="plain wide" onClick={() => actions.go("army")}>
              Ouvrir l’armée
            </button>
          </>
        )}
        {kind === "palace" && <Lineage game={game} />}
        {kind === "temple" && level > 0 && <Patron state={state} actions={actions} />}
        {kind === "academy" && level > 0 && (
          <button type="button" class="plain wide" onClick={() => actions.go("research")}>
            Ouvrir la recherche
          </button>
        )}
        {kind === "harbor" && level > 0 && (
          <button type="button" class="plain wide" onClick={() => actions.go("archipelago")}>
            Ouvrir l’archipel
          </button>
        )}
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
            <div class="cost">
              <Price cost={next.cost} missing={next.missing} />
              <span class="time">{span(next.time * 1000)}</span>
            </div>
            {reason && <p class="reason">{reason}</p>}
            <button type="button" class="act main" disabled={next.refusal !== null} onClick={() => actions.build(kind)}>
              {game.queue.length && !next.refusal ? "Ajouter à la file" : next.level === 1 ? "Construire" : "Améliorer"}
            </button>
            {abroad && game.levels.harbor > 0 && (
              <button type="button" class="plain wide" onClick={() => actions.go("archipelago")}>
                Ouvrir l’archipel
              </button>
            )}
          </>
        )}
        {reason && !open && <p class="note">{reason}</p>}
        {isUnique(kind) && level > 0 && <Raze kind={kind} state={state} actions={actions} />}
      </div>
    </section>
  );
}

/** An island and what can be exchanged there. */
function IslandPanel({ id, state, e, actions }: Props & { id: IslandId; e: Economy }) {
  const { game, now } = state;
  const island = ISLANDS[id];
  const [gives, setGives] = useState<Resource>(island.takes[0]);
  // A share rather than an amount: the stocks move while the player thinks.
  const [share, setShare] = useState(1);
  const { price, most, time, refusal } = deal(game, id, gives, now);
  const load = Math.floor(most * share);
  const bought = Math.floor(load * price);
  return (
    <section class="panel box" aria-label={island.name}>
      <Title text={island.name} close={() => actions.chooseIsland(null)} />
      <div class="body">
        <p>{island.about}</p>
        {game.colonies[id].level > 0 && <Colony id={id} state={state} e={e} actions={actions} />}
        {refusal === "harbor" ? (
          <>
            <p class="note">
              {game.levels.harbor
                ? `Trop loin pour ton port : il doit atteindre le niveau ${island.harbor}.`
                : `Il te faut un port de niveau ${island.harbor}.`}
            </p>
            <button type="button" class="plain wide" onClick={() => actions.select("harbor")}>
              Voir le port
            </button>
          </>
        ) : (
          <>
            <h3>Tu donnes</h3>
            <div class="choice">
              {island.takes.map((r) => (
                <button key={r} type="button" class="plain" aria-pressed={r === gives} onClick={() => setGives(r)}>
                  <TokenImage name={r} />
                  <span>
                    {capital(RESOURCE_NAMES[r])}
                    <small>{amount(stockAt(game, r, now, e))}</small>
                  </span>
                </button>
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={share * 100}
              aria-label="Part de la cale à remplir"
              aria-valuetext={`${load} ${RESOURCE_NAMES[gives]}`}
              style={{ "--fill": `${share * 100}%` }}
              onInput={(ev) => setShare(Number(ev.currentTarget.value) / 100)}
            />
            <div class="swap">
              <span>
                <TokenImage name={gives} />−{amount(load)}
              </span>
              <span aria-hidden="true">→</span>
              <span>
                <TokenImage name={island.sells} />+{amount(bought)}
              </span>
            </div>
            <dl>
              <div>
                <dt>Aller et retour</dt>
                <dd>{span(time)}</dd>
              </div>
              <div>
                <dt>Voyages terminés</dt>
                <dd>{game.trips[id]}</dd>
              </div>
            </dl>
            {refusal === "ships" && <p class="reason">Tous tes navires sont en mer.</p>}
            {!refusal && bought < 1 && <p class="reason">Pas assez de {RESOURCE_NAMES[gives]} pour ce voyage.</p>}
            <button
              type="button"
              class="act main"
              disabled={refusal !== null || bought < 1}
              onClick={() => actions.sail(id, gives, load)}
            >
              Envoyer un navire
            </button>
            {!game.colonies[id].level && <Colony id={id} state={state} e={e} actions={actions} />}
          </>
        )}
      </div>
    </section>
  );
}

/** Our colony on an island, or what it takes to found one. */
function Colony({ id, state, e, actions }: Props & { id: IslandId; e: Economy }) {
  const { game, now } = state;
  const { level, ends } = game.colonies[id];
  const next = colonyOffer(game, id, now);
  const good = RESOURCE_NAMES[ISLANDS[id].sells];
  const reason = colonyText(next, e.rates, game.trips[id]);
  const known = next.refusal !== "max" && next.refusal !== "trips" && !ends;
  const count = colonyCount(game);
  const share = (n: number): string => `${Math.round(n * 100)} %`;
  return (
    <section class="colony" aria-label="Colonie">
      <h3>Colonie {level > 0 && <small>niveau {level}</small>}</h3>
      {level > 0 && (
        <p>
          Elle livre {amount(colonyYield(id, level))} de {good} par heure.
        </p>
      )}
      {ends > 0 && (
        <div class="batch">
          <span>
            {level ? `Niveau ${level + 1}` : "Tes colons s’installent"}, {span(ends - now)}
          </span>
          <i style={{ transform: `scaleX(${clamp(1 - (ends - now) / (next.time * 1000), 0, 1)})` }} />
        </div>
      )}
      {!level && !ends && <p>{SETTLERS} colons y fondent un comptoir qui livre le bien de l’île sans navire.</p>}
      {known && (
        <>
          <dl>
            <div>
              <dt>{capital(good)}</dt>
              <dd>
                {level > 0 && <span>{rate(colonyYield(id, level))} → </span>}
                <b>{rate(colonyYield(id, level + 1))}</b>
              </dd>
            </div>
            {!level && (
              <div>
                <dt>Corruption de la cité</dt>
                <dd>
                  <span>{share(corruption(count, game.levels.palace))} → </span>
                  <b>{share(corruption(count + 1, game.levels.palace))}</b>
                </dd>
              </div>
            )}
          </dl>
          <div class="cost">
            <Price cost={next.cost} missing={next.missing} />
            <span class="time">{span(next.time * 1000)}</span>
          </div>
        </>
      )}
      {reason && <p class="reason">{reason}</p>}
      {known && (
        <button type="button" class="act main" disabled={next.refusal !== null} onClick={() => actions.settle(id)}>
          {level ? "Agrandir la colonie" : "Fonder une colonie"}
        </button>
      )}
    </section>
  );
}

function Research({ state, e, actions }: Props & { e: Economy }) {
  const { game, now } = state;
  const science = stockAt(game, "science", now, e);
  return (
    <section class="research sheet box" aria-label="Recherche">
      <Title text="Recherche" close={() => actions.go("city")} />
      <div class="body">
        {game.levels.academy === 0 ? (
          <p class="lead">
            Construis l’académie et affecte des savants : la science paie les découvertes.
            <button type="button" class="plain" onClick={() => actions.select("academy")}>
              Voir l’académie
            </button>
          </p>
        ) : (
          <p class="lead">
            <span>
              <b>{amount(science)}</b> science, {rate(e.rates.science)}
            </span>
            <button type="button" class="plain" onClick={() => actions.select("academy")}>
              Affecter des savants
            </button>
          </p>
        )}
        <div class="branches">
          {BRANCH_IDS.map((id) => (
            <section key={id}>
              <h3>{BRANCHES[id].name}</h3>
              <ol>
                {BRANCHES[id].techs.map((tech, i) => {
                  const step = game.research[id];
                  const current = i === step;
                  const wait = e.rates.science > 0 ? ((TECH_COST[i] - science) / e.rates.science) * HOUR : 0;
                  return (
                    <li key={tech.name} class={i < step ? "got" : current ? "current" : ""}>
                      <b>{tech.name}</b>
                      <span>{tech.effect}</span>
                      {i < step && <small>Acquis</small>}
                      {i > step && <small>{amount(TECH_COST[i])} science</small>}
                      {current && (
                        <button
                          type="button"
                          class="act"
                          disabled={!affordable(game, id, science)}
                          onClick={() => actions.learn(id)}
                        >
                          <TokenImage name="science" />
                          {amount(TECH_COST[i])}
                          {wait > 0 && <small>dans {span(wait)}</small>}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </div>
    </section>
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
          class="plain"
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
          class="plain"
          aria-label="Un de plus"
          disabled={count >= most}
          onClick={() => set(count + 1)}
        >
          +
        </button>
        <button type="button" class="plain" disabled={count >= most} onClick={() => set(most)}>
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
      <section class="welcome box" role="dialog" aria-modal="true" aria-label="Pendant ton absence">
        <Title text="Pendant ton absence" />
        <div class="body">
          <p>
            La cité a continué sans toi pendant {span(Math.floor(absence.lasted / 60_000) * 60_000)}.
            {absence.landed > 0 &&
              ` ${absence.landed > 1 ? `${absence.landed} navires sont rentrés` : "Un navire est rentré"} au port.`}
          </p>
          {absence.built.length > 0 && (
            <ul class="built">
              {absence.built.map(([kind, level]) => (
                <li key={kind}>
                  <img src={portraits.building(kind, tierOf(kind, level))} alt="" />
                  <span>
                    {BUILDINGS[kind].name} : niveau {level}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {absence.odyssey && (
            <p>
              {absence.odyssey === "stop"
                ? "Ton navire a touché terre dans la brume. Il attend tes ordres."
                : "Ton navire est revenu de la brume."}
            </p>
          )}
          {absence.wonder > 0 && (
            <p>
              {absence.wonder === STAGES.length
                ? "Le Colosse est achevé."
                : `Le Colosse a grandi : ${STAGES[absence.wonder - 1].name.toLowerCase()}, c’est fait.`}
            </p>
          )}
          {absence.colonies.map(([id, level]) => (
            <p key={id}>
              {level === 1
                ? `Ta colonie de ${ISLANDS[id].name} est fondée.`
                : `Colonie de ${ISLANDS[id].name} : niveau ${level}.`}
            </p>
          ))}
          {absence.reports.length > 0 && (
            <ul class="reports">
              {absence.reports.map((r) => (
                <ReportLine key={r.at} report={r} />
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
          <button type="button" class="act main" onClick={actions.closeAbsence}>
            Voir la cité
          </button>
        </div>
      </section>
    </div>
  );
}

export const AWAY = HOUR / 12;
