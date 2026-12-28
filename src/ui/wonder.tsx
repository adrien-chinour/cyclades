import { useState } from "preact/hooks";
import { clamp } from "../core/math.ts";
import { STAGE_PERKS, STAGES, WONDER_FROM, WONDER_PERKS } from "../data/wonder.ts";
import { HOUR } from "../game/economy.ts";
import { gift, wanting } from "../game/wonder.ts";
import type { UiActions, UiState } from "./app.tsx";
import { amount, perkLines, RESOURCE_NAMES, span } from "./format.ts";
import { capital, entries, portraits, Title, TokenImage } from "./parts.tsx";

const SHARES: readonly [number, string][] = [
  [0.25, "Un quart"],
  [0.5, "La moitié"],
  [1, "Tout"],
];

/** The site of the wonder: what it lacks, what the city brings, and the work under way. */
export function WonderPanel({ state, actions }: { state: UiState; actions: UiActions }) {
  const { game, now } = state;
  const { stage, given, ends } = game.wonder;
  const [share, setShare] = useState(0.5);
  const open = game.levels.palace >= WONDER_FROM;
  const next = STAGES[stage];
  const brings = gift(game, share, now);
  const need = wanting(game);
  return (
    <section class="panel box wonder" aria-label="Le Colosse">
      <Title text="Le Colosse" close={() => actions.select(null)} />
      <figure class={stage ? "" : "plan"}>
        <img src={portraits.wonder(stage || STAGES.length)} alt="" draggable={false} />
      </figure>
      <div class="body">
        {open && (
          <ol class="stops" aria-label={`${stage} étapes sur ${STAGES.length}`}>
            {STAGES.map((s, i) => (
              <li key={s.name} class={i < stage ? "got" : i === stage && ends ? "next" : ""} />
            ))}
          </ol>
        )}
        {!open && (
          <>
            <p>Un rocher nu, à l’entrée de la baie. On y verrait bien quelque chose de très grand.</p>
            <p class="note">Il te faut un palais de niveau {WONDER_FROM}.</p>
          </>
        )}
        {open && !next && (
          <>
            <p>Il est debout. Les navires le voient avant de voir l’île.</p>
            <dl>
              {perkLines({ mood: STAGE_PERKS.mood! * STAGES.length, ...WONDER_PERKS }).map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>
                    <b>{value}</b>
                  </dd>
                </div>
              ))}
            </dl>
            <h3>Et maintenant ?</h3>
            <p>D’autres îles n’ont encore jamais vu de ville. Tu peux rester ici aussi longtemps que tu veux.</p>
            <button type="button" class="act main" onClick={actions.openFounding}>
              Fonder une nouvelle cité
            </button>
          </>
        )}
        {open && next && (
          <>
            <h3>{next.name}</h3>
            <p>{next.text}</p>
            {ends > 0 ? (
              <div class="batch">
                <span>Chantier en cours, {span(ends - now)}</span>
                <i style={{ transform: `scaleX(${clamp(1 - (ends - now) / (next.hours * HOUR), 0, 1)})` }} />
              </div>
            ) : (
              <>
                <ul class="needs">
                  {entries(next.cost).map(([r, n]) => {
                    const got = given[r] ?? 0;
                    return (
                      <li key={r}>
                        <TokenImage name={r} />
                        <span class="gauge">
                          <span class="sr">{capital(RESOURCE_NAMES[r])} : </span>
                          <i style={{ transform: `scaleX(${got / n})` }} />
                          <span>
                            {amount(got)} / {amount(n)}
                          </span>
                        </span>
                        {need[r] ? (
                          <button
                            type="button"
                            class="plain"
                            disabled={!brings[r]}
                            aria-label={`Verser ${amount(brings[r] ?? 0)} ${RESOURCE_NAMES[r]}`}
                            onClick={() => actions.offerWonder({ [r]: brings[r] })}
                          >
                            +{amount(brings[r] ?? 0)}
                          </button>
                        ) : (
                          <b class="full">Complet</b>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <div class="shares" role="group" aria-label="Part des réserves à verser">
                  {SHARES.map(([value, text]) => (
                    <button
                      key={value}
                      type="button"
                      class="plain"
                      aria-pressed={share === value}
                      onClick={() => setShare(value)}
                    >
                      {text}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  class="act main"
                  disabled={!entries(brings).length}
                  onClick={() => actions.offerWonder(brings)}
                >
                  Verser au chantier
                </button>
                <p class="note">
                  Les travaux commencent quand tout est là et durent {next.hours} heures. Bonheur +{STAGE_PERKS.mood} à
                  la fin.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
