import { useState } from "preact/hooks";
import { clamp } from "../core/math.ts";
import { BUILDINGS } from "../data/city.ts";
import {
  garrison,
  lairForce,
  lairLoot,
  LAIR_MAX,
  raidForce,
  SEATS,
  UNIT_IDS,
  UNITS,
  WALLS,
  type Army,
  type Unit,
} from "../data/war.ts";
import { perksOf } from "../data/research.ts";
import { boarding, drill } from "../game/commands.ts";
import type { Economy } from "../game/economy.ts";
import type { Report } from "../game/state.ts";
import { assaultForecast, defence, raidForecast, strength, type Forecast } from "../game/war.ts";
import type { UiActions, UiState } from "./app.tsx";
import { amount, DRILL_TEXT, span } from "./format.ts";
import { entries, Price, scaleCost, Title, TokenImage } from "./parts.tsx";

interface Props {
  state: UiState;
  actions: UiActions;
  e: Economy;
}

const RAID_TEXT: Record<Forecast, string> = {
  win: "Ta cité est prête à les repousser.",
  unsure: "L’issue est incertaine.",
  lose: "Ta cité cédera : renforce-la.",
};
const LAIR_TEXT: Record<Forecast, string> = {
  win: "Victoire assurée",
  unsure: "Issue incertaine",
  lose: "Défaite probable",
};

/** A raid on its way, in sight from the city and the map. */
export function Threat({ state, e, actions }: Props) {
  const { game, now } = state;
  if (!game.raidAt) return null;
  const forecast = raidForecast(game, e.paid);
  return (
    <button type="button" class={`threat box ${forecast}`} onClick={() => actions.go("army")}>
      <b>Pirates en vue dans {span(game.raidAt - now)}</b>
      <span class="hint">{RAID_TEXT[forecast]}</span>
    </button>
  );
}

/** One kind of unit: how many, and the order to train more. */
export function Trainer({ unit, state, actions }: { unit: Unit; state: UiState; actions: UiActions }) {
  const { game, now } = state;
  const info = UNITS[unit];
  const { most, time, refusal } = drill(game, unit, now);
  // A share, as for cargoes: what the city can afford moves all the time.
  const [share, setShare] = useState<number | null>(null);
  const count = most ? Math.max(1, share === null ? Math.min(5, most) : Math.round(most * share)) : 0;
  const batch = game.training.find((b) => b.unit === unit);
  const away = game.expedition?.army[unit] ?? 0;
  const set = (n: number) => setShare(clamp(n, 1, most) / most);
  return (
    <section class="unit" aria-label={info.plural}>
      <TokenImage name={unit} />
      <div>
        <h4>
          {info.plural} <b>{game.army[unit]}</b>
          {away > 0 && <small> et {away} en mer</small>}
        </h4>
        <p>{info.role}</p>
      </div>
      {batch ? (
        <div class="batch">
          <span>
            {batch.count} en formation, {span(batch.ends - now)}
          </span>
          <i style={{ transform: `scaleX(${clamp((now - batch.starts) / (batch.ends - batch.starts), 0, 1)})` }} />
        </div>
      ) : (
        <>
          <Price cost={scaleCost(info.cost, Math.max(1, count))} />
          <span class="time">
            {info.crew * Math.max(1, count)} hab. · {span(time * Math.max(1, count))}
          </span>
          {refusal ? (
            <p class="reason">{DRILL_TEXT[refusal]}</p>
          ) : (
            <div class="order">
              {most > 1 && (
                <input
                  type="range"
                  min={1}
                  max={most}
                  value={count}
                  aria-label={`${info.plural} à former`}
                  style={{ "--fill": `${((count - 1) / (most - 1)) * 100}%` }}
                  onInput={(ev) => set(Number(ev.currentTarget.value))}
                />
              )}
              <button type="button" class="act" onClick={() => actions.train(unit, count)}>
                Former {count}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Forces({ rows }: { rows: [string, number, number][] }) {
  return (
    <table class="forces">
      <thead>
        <tr>
          <td />
          <th scope="col">Toi</th>
          <th scope="col">Pirates</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, ours, theirs]) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            <td>{amount(ours)}</td>
            <td>{amount(theirs)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Defence({ state, e }: Props) {
  const { game, now } = state;
  const ours = defence(game, e.paid);
  if (!game.raidAt)
    return (
      <section>
        <h3>Défense de la cité</h3>
        <p>
          Aucun pirate en vue. Force {amount(ours.land)} à terre, {amount(ours.sea)} en mer.
        </p>
        <p>Les pirates attaquent une cité dont le palais atteint le niveau 5, jamais plus d’une fois en ton absence.</p>
      </section>
    );
  const theirs = raidForce(game.raidLevel);
  const forecast = raidForecast(game, e.paid);
  return (
    <section>
      <h3>Pirates en vue dans {span(game.raidAt - now)}</h3>
      <Forces
        rows={[
          ["À terre", ours.land, theirs.land],
          ["En mer", ours.sea, theirs.sea],
        ]}
      />
      <p class={forecast === "win" ? "good" : "warn"}>{RAID_TEXT[forecast]}</p>
      <p>
        Tes habitants aident les soldats restés en ville.
        {game.levels.barracks > 0 && ` La caserne ajoute ${Math.round(WALLS * game.levels.barracks * 100)} %.`} Une
        défaite coûte une part du bois, du vin et de l’or, jamais un bâtiment.
      </p>
    </section>
  );
}

function Lair({ state, e, actions }: Props) {
  const { game, now } = state;
  const [shares, setShares] = useState<Army>({ hoplite: 1, archer: 1, trireme: 1 });
  const { expedition } = game;
  if (expedition) {
    const end = expedition.fought ? expedition.returns : expedition.strikes;
    return (
      <section>
        <h3>Expédition</h3>
        <p>
          {expedition.fought ? "Retour au port" : `Assaut du repaire ${expedition.level}`} dans {span(end - now)}.
        </p>
        {entries(expedition.loot).length > 0 && <Price cost={expedition.loot} />}
      </section>
    );
  }
  if (game.lair > LAIR_MAX)
    return (
      <section>
        <h3>Repaires de pirates</h3>
        <p>Tu as pris tous les repaires : la mer est à toi.</p>
      </section>
    );
  const wanted = Object.fromEntries(UNIT_IDS.map((u) => [u, Math.round(game.army[u] * shares[u])])) as Army;
  const army = boarding(game, wanted);
  const soldiers = army.hoplite + army.archer;
  const left = wanted.hoplite + wanted.archer - soldiers;
  const theirs = lairForce(game.lair);
  const ours = strength(game, army, e.paid);
  const forecast = assaultForecast(game, army, e.paid);
  const { loot } = perksOf(game.research);
  return (
    <section>
      <h3>Repaire {game.lair}</h3>
      <Forces
        rows={[
          ["À terre", ours.land, theirs.land],
          ["En mer", ours.sea, theirs.sea],
        ]}
      />
      {UNIT_IDS.filter((u) => game.army[u] > 0).map((u) => (
        <label key={u} class="send">
          <span>{UNITS[u].plural}</span>
          <input
            type="range"
            min={0}
            max={game.army[u]}
            value={wanted[u]}
            style={{ "--fill": `${(wanted[u] / game.army[u]) * 100}%` }}
            onInput={(ev) => setShares({ ...shares, [u]: Number(ev.currentTarget.value) / game.army[u] })}
          />
          <b>{army[u]}</b>
        </label>
      ))}
      {left > 0 && (
        <p>
          {left} soldat{left > 1 ? "s" : ""} sans place : une trière en porte {SEATS}.
        </p>
      )}
      <div class="booty">
        <span>Butin</span>
        <Price cost={scaleCost(lairLoot(game.lair), loot)} />
      </div>
      {army.trireme && soldiers ? (
        <p class={forecast === "win" ? "good" : "warn"}>{LAIR_TEXT[forecast]}</p>
      ) : (
        <p class="reason">Il faut des soldats et une trière pour les porter.</p>
      )}
      <button type="button" class="act main" disabled={!army.trireme || !soldiers} onClick={() => actions.attack(army)}>
        Attaquer le repaire
      </button>
    </section>
  );
}

const reportTitle = (r: Report): string =>
  r.kind === "raid"
    ? r.won
      ? "Raid repoussé"
      : "Cité pillée"
    : r.won
      ? `Repaire ${r.level} pris`
      : `Échec au repaire ${r.level}`;

export function ReportLine({ report, now }: { report: Report; now?: number }) {
  const lost = UNIT_IDS.filter((u) => report.lost[u] > 0).map(
    (u) => `${report.lost[u]} ${(report.lost[u] > 1 ? UNITS[u].plural : UNITS[u].name).toLowerCase()}`,
  );
  const goods = entries(report.goods).filter(([, n]) => n > 0);
  const plundered = report.kind === "raid" && !report.won;
  return (
    <li class={report.won ? "won" : "lost"}>
      <b>{reportTitle(report)}</b>
      {now !== undefined && (
        <small>il y a {span(Math.max(60_000, Math.floor((now - report.at) / 60_000) * 60_000))}</small>
      )}
      <span>
        Force {amount(report.ours)} contre {amount(report.theirs)}.{" "}
        {lost.length ? `Pertes : ${lost.join(", ")}.` : "Aucune perte."}
      </span>
      {goods.length > 0 && (
        <div class="booty">
          <span>{plundered ? "Volé" : "Butin"}</span>
          <Price cost={Object.fromEntries(goods)} />
        </div>
      )}
    </li>
  );
}

export function ArmyScreen({ state, e, actions }: Props) {
  const { game, now } = state;
  return (
    <section class="army sheet box" aria-label="Armée">
      <Title text="Armée" close={() => actions.go("city")} />
      <div class="body columns">
        <div>
          {(["barracks", "shipyard"] as const).map((kind) => (
            <section key={kind}>
              <h3>
                {BUILDINGS[kind].name}{" "}
                <small>
                  {game.levels[kind]
                    ? `${UNIT_IDS.filter((u) => UNITS[u].building === kind).reduce((n, u) => n + game.army[u] + (game.expedition?.army[u] ?? 0), 0)} sur ${garrison(kind, game.levels[kind])}`
                    : ""}
                </small>
              </h3>
              {game.levels[kind] ? (
                UNIT_IDS.filter((u) => UNITS[u].building === kind).map((u) => (
                  <Trainer key={u} unit={u} state={state} actions={actions} />
                ))
              ) : (
                <>
                  <p>{BUILDINGS[kind].role}</p>
                  <button type="button" class="plain wide" onClick={() => actions.select(kind)}>
                    {kind === "barracks" ? "Voir la caserne" : "Voir le chantier naval"}
                  </button>
                </>
              )}
            </section>
          ))}
          {e.upkeep > 0 && (
            <p class={`upkeep ${e.paid < 1 ? "warn" : ""}`}>
              Soldes : {amount(e.upkeep)} d’or par heure.
              {e.paid < 1 && " L’or manque : tes soldats se battent moins bien."}
            </p>
          )}
        </div>
        <Defence state={state} e={e} actions={actions} />
        <div>
          <Lair state={state} e={e} actions={actions} />
          {game.reports.length > 0 && (
            <section>
              <h3>Rapports</h3>
              <ul class="reports">
                {game.reports.map((r) => (
                  <ReportLine key={r.at} report={r} now={now} />
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </section>
  );
}
