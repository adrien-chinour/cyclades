import { COVER, KIND_IDS, KINDS, LAST_TURN, matchupText, type Kind } from "../data/tactics.ts";
import {
  bestStrike,
  fallen,
  fieldOf,
  forecast,
  present,
  soldiers,
  type Battle,
  type Strike,
  type Troop,
} from "../game/tactics.ts";
import type { Cost } from "../data/balance.ts";
import { HEALED } from "../data/war.ts";
import { Price, Title } from "./parts.tsx";

/** Cards of the turn-based battle. */

export interface BattleUi {
  battle: Battle;
  level: number;
  /** What a victory brings. */
  loot: Cost;
  /** Before landing: the group about to change places. */
  moving: number | null;
  /** Group being ordered about, or looked at. */
  chosen: number | null;
  aim: Strike | null;
  /** Foe the player pointed at, out of reach. */
  far: number | null;
  /** The last walk can be taken back. */
  undo: Battle | null;
  busy: boolean;
  auto: boolean;
  /** Asked to give up: waiting for a yes. */
  leaving: boolean;
}
export interface BattleActions {
  /** Picks a group to move, then the one it changes places with. */
  move: (id: number) => void;
  start: () => void;
  aimAt: (foe: number) => void;
  /** Walks towards the foe out of reach. */
  approach: () => void;
  tapTroop: (id: number) => void;
  strike: () => void;
  dropAim: () => void;
  guard: () => void;
  undo: () => void;
  endTurn: () => void;
  toggleAuto: () => void;
  retreat: () => void;
  stay: () => void;
  giveUp: () => void;
  /** Back to the city; the battle waits. */
  close: () => void;
}

const PATHS: Record<Kind, string> = {
  hoplite: "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm0 3.2 5.2 11.6h-3L12 11.8l-2.2 5.5h-3Z",
  archer:
    "M5 3c9 0 16 7 16 16l-2.2-.2C18.400 11.500 12.500 5.600 5.200 5.200ZM3 19.600 13.800 8.800l1.500 1.500L4.500 21.100H3Zm12-14 4.500-1-1 4.500Z",
  rider: "M7 21c0-4 1.600-6 3.600-8L7.400 14.600 4.500 12.500 9 6l1-3.500L13 5c4.500 1 7 5 7 9.500V21Z",
};
export function Glyph({ kind }: { kind: Kind }) {
  return (
    <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[kind]} fill="currentColor" fill-rule="evenodd" />
    </svg>
  );
}

const many = (n: number, kind: Kind): string => `${n} ${(n > 1 ? KINDS[kind].plural : KINDS[kind].name).toLowerCase()}`;

export function Labels({
  battle,
  counts,
  prey,
  tap,
}: {
  battle: Battle;
  counts: ReadonlyMap<number, number>;
  /** Foes the chosen group can strike. */
  prey: ReadonlySet<number>;
  tap: (id: number) => void;
}) {
  return (
    <>
      {battle.troops.map((t) => (
        <button
          type="button"
          key={t.id}
          onClick={() => tap(t.id)}
          data-id={t.id}
          class={`troop ${t.side} ${t.done && battle.side === t.side && t.side === "us" ? "done" : ""} ${prey.has(t.id) ? "prey" : ""}`}
        >
          <Glyph kind={t.kind} />
          {counts.get(t.id) ?? 0}
          {t.guard && <i title="En garde">◆</i>}
        </button>
      ))}
    </>
  );
}

function Prepare({ ui, actions }: { ui: BattleUi; actions: BattleActions }) {
  const { battle } = ui;
  const terrain = fieldOf(battle);
  // As they stand on the beach, from left to right.
  const ours = battle.troops.filter((t) => t.side === "us").toSorted((a, b) => a.at - b.at);
  return (
    <section class="card prepare box" aria-label="Préparer la bataille">
      <small class="level">Repaire {ui.level}</small>
      <h2>{terrain.name}</h2>
      <p>{terrain.about}</p>
      <h3>Tes groupes</h3>
      <ul class="groups">
        {ours.map((t) => (
          <li key={t.id}>
            <button type="button" class="plain" aria-pressed={ui.moving === t.id} onClick={() => actions.move(t.id)}>
              <Glyph kind={t.kind} />
              <b>{t.start}</b>
              <small>{KINDS[t.kind].plural}</small>
            </button>
            {t.lands > 1 && <small class="late">tour {t.lands}</small>}
          </li>
        ))}
      </ul>
      {ours.length > 1 && (
        <p class="hint">
          {ui.moving === null
            ? "Touche deux groupes pour échanger leurs places."
            : "Touche le groupe avec qui échanger."}
        </p>
      )}
      <ul class="cycle">
        {KIND_IDS.map((k) => (
          <li key={k}>
            <Glyph kind={k} />
            <span>{matchupText(k)}</span>
          </li>
        ))}
      </ul>
      <button type="button" class="act main" onClick={actions.start}>
        Débarquer
      </button>
    </section>
  );
}

function Aim({ ui, troop, actions }: { ui: BattleUi; troop: Troop; actions: BattleActions }) {
  const aim = ui.aim!;
  const target = ui.battle.troops.find((t) => t.id === aim.target)!;
  const f = forecast(ui.battle, troop, target, aim.from, aim.path.length > 1 ? aim.path.length - 1 : troop.steps);
  const left = soldiers(target) - f.killed;
  return (
    <section class="card orders box" aria-label="Attaque">
      <div class="duel">
        <div class="us">
          <Glyph kind={troop.kind} />
          <b>{f.lost ? `−${f.lost}` : "0"}</b>
          <small>{KINDS[troop.kind].plural}</small>
        </div>
        <span>{f.shot ? "tirent sur" : "attaquent"}</span>
        <div class="them">
          <Glyph kind={target.kind} />
          <b>−{f.killed}</b>
          <small>{KINDS[target.kind].plural}</small>
        </div>
      </div>
      <p>
        {left ? `Il en restera ${left}.` : "Le groupe ennemi est anéanti."}{" "}
        {f.shot ? "Pas de riposte." : f.answered ? "" : left ? "Il a déjà riposté ce tour." : ""}
      </p>
      <div class="row">
        <button type="button" class="act" onClick={actions.strike}>
          {f.shot ? "Tirer" : "Attaquer"}
        </button>
        <button type="button" class="plain" onClick={actions.dropAim}>
          Annuler
        </button>
      </div>
    </section>
  );
}

function Card({ ui, troop, actions }: { ui: BattleUi; troop: Troop; actions: BattleActions }) {
  const info = KINDS[troop.kind];
  const ours = troop.side === "us";
  const high = fieldOf(ui.battle).hills.includes(troop.at);
  const targets = present(ui.battle, "them").flatMap((foe) => {
    const s = ours ? bestStrike(ui.battle, troop, foe.id) : null;
    if (!s) return [];
    return {
      foe,
      killed: forecast(ui.battle, troop, foe, s.from, s.path.length > 1 ? s.path.length - 1 : troop.steps).killed,
    };
  });
  targets.sort((x, y) => y.killed - x.killed);
  const advice = targets.length
    ? "Touche un ennemi en rouge pour l’attaquer."
    : troop.walked
      ? "Personne à portée d’ici."
      : "Personne à portée. Touche une case bleue pour avancer.";
  return (
    <section class={`card orders box ${troop.side}`} aria-label={info.plural}>
      <h2>
        <Glyph kind={troop.kind} />
        {many(soldiers(troop), troop.kind)} {!ours && <small>pirates</small>}
      </h2>
      <p>
        {matchupText(troop.kind)} {info.role}
        {high &&
          ` Sur la colline : ${Math.round((1 - COVER) * 100)} % de dégâts en moins${troop.kind === "archer" ? ", portée 4" : ""}.`}
      </p>
      {ours && !troop.done && (
        <>
          {ui.far !== null && targets.length === 0 && !troop.walked && (
            <button type="button" class="act wide" onClick={actions.approach}>
              Trop loin : s’approcher
            </button>
          )}
          <p class="next">{advice}</p>
          {targets.slice(0, 1).map(({ foe, killed }) => (
            <button key={foe.id} type="button" class="act wide" onClick={() => actions.aimAt(foe.id)}>
              Attaquer les {many(soldiers(foe), foe.kind)} · −{killed}
            </button>
          ))}
          <div class="row">
            {troop.walked && !targets.length && (
              <button type="button" class="act" onClick={actions.guard}>
                Groupe suivant
              </button>
            )}
            {(!troop.walked || targets.length > 0) && (
              <button
                type="button"
                class="plain"
                onClick={actions.guard}
                title="30 % de dégâts en moins jusqu’au prochain tour"
              >
                Rester en garde
              </button>
            )}
            {ui.undo && (
              <button type="button" class="plain" onClick={actions.undo}>
                Revenir
              </button>
            )}
          </div>
        </>
      )}
      {ours && troop.done && <p class="hint">A fini son tour.</p>}
    </section>
  );
}

function Fight({ ui, actions }: { ui: BattleUi; actions: BattleActions }) {
  const { battle } = ui;
  const ours = battle.side === "us";
  const troop = battle.troops.find((t) => t.id === ui.chosen);
  const waiting = present(battle, "us").filter((t) => !t.done).length;
  const idle = battle.landed && ours && !ui.busy && !ui.auto && !battle.over;
  return (
    <>
      <section class="turn box">
        <b>{!battle.landed ? "Avant l’assaut" : ours ? "À toi" : "Les pirates jouent"}</b>
        <small>
          Tour {battle.turn} sur {LAST_TURN}
        </small>
      </section>
      <div class="tools">
        <button type="button" class="plain box" aria-pressed={ui.auto} onClick={actions.toggleAuto}>
          {ui.auto ? "Reprendre la main" : "Automatique"}
        </button>
        <button type="button" class="plain box" onClick={actions.retreat}>
          Se replier
        </button>
        <button type="button" class="plain box" onClick={actions.close} title="La bataille t’attendra">
          Cité
        </button>
      </div>
      <div class="bottom">
        {idle && troop && ui.aim && <Aim ui={ui} troop={troop} actions={actions} />}
        {idle && troop && !ui.aim && <Card ui={ui} troop={troop} actions={actions} />}
        {idle && !troop && (
          <p class="card tip box">
            {waiting ? "Touche un de tes groupes, en bleu, pour lui donner un ordre." : "Tous tes groupes ont joué."}
          </p>
        )}
        {idle && (
          <button type="button" class={waiting ? "plain box end" : "act end"} onClick={actions.endTurn}>
            Finir le tour{waiting ? ` · ${waiting}` : ""}
          </button>
        )}
      </div>
    </>
  );
}

function End({ ui, actions }: { ui: BattleUi; actions: BattleActions }) {
  const { battle } = ui;
  const won = battle.over === "won";
  const down = fallen(battle, "us");
  const healed = Math.floor(down * HEALED);
  const start = battle.troops.filter((t) => t.side === "us").reduce((n, t) => n + t.start, 0);
  return (
    <div class="veil">
      <section class="outcome box" role="dialog" aria-modal="true" aria-label="Fin de la bataille">
        <Title text={won ? "Victoire" : "Défaite"} />
        <div class="body">
          <p>
            {won
              ? `Le repaire ${ui.level} est pris, en ${battle.turn} tour${battle.turn > 1 ? "s" : ""}.`
              : battle.turn >= LAST_TURN && down < start
                ? "Le temps a manqué : des renforts pirates arrivent. Tes navires repartent."
                : "Tes derniers hommes regagnent les navires. Le repaire t’attendra."}
          </p>
          <dl>
            <div>
              <dt>Tombés</dt>
              <dd>
                <b>{down}</b> sur {start}
              </dd>
            </div>
            {healed > 0 && (
              <div>
                <dt>Seulement blessés</dt>
                <dd>
                  <b>environ {healed}</b>
                </dd>
              </div>
            )}
            <div>
              <dt>Pirates vaincus</dt>
              <dd>
                <b>{fallen(battle, "them")}</b>
              </dd>
            </div>
          </dl>
          {won && (
            <div class="booty">
              <span>Butin</span>
              <Price cost={ui.loot} />
            </div>
          )}
          <button type="button" class="act main" onClick={actions.close}>
            Rentrer au port
          </button>
        </div>
      </section>
    </div>
  );
}

function Leaving({ actions }: { actions: BattleActions }) {
  return (
    <div class="veil">
      <section class="outcome box" role="dialog" aria-modal="true" aria-label="Se replier">
        <Title text="Se replier ?" />
        <div class="body">
          <p>
            Tes navires rentrent sans butin, avec les survivants et la moitié des hommes tombés. Le repaire reste à
            prendre.
          </p>
          <div class="row">
            <button type="button" class="act" onClick={actions.stay}>
              Continuer
            </button>
            <button type="button" class="plain" onClick={actions.giveUp}>
              Se replier
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function BattleApp({ ui, actions }: { ui: BattleUi; actions: BattleActions }) {
  return (
    <>
      <Fight ui={ui} actions={actions} />
      {!ui.battle.landed && <Prepare ui={ui} actions={actions} />}
      {ui.battle.over && !ui.busy && <End ui={ui} actions={actions} />}
      {ui.leaving && !ui.battle.over && <Leaving actions={actions} />}
    </>
  );
}
