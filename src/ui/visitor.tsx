import { useEffect } from "preact/hooks";
import { faceOf, visitOf, type Answer, type VisitId } from "../data/visitors.ts";
import { UNITS } from "../data/war.ts";
import type { Economy } from "../game/economy.ts";
import { outcome, type Outcome } from "../game/visitors.ts";
import type { UiActions, UiState } from "./app.tsx";
import { shortText } from "./format.ts";
import { entries, Price, TokenImage } from "./parts.tsx";

interface Props {
  state: UiState;
  actions: UiActions;
}

/** The dialogue on screen: the question, then what the answer brought. */
export interface Talk {
  id: VisitId;
  said: { answer: Answer; result: Outcome } | null;
}

/** Someone waits in the bay. */
export function Caller({ state, actions }: Props) {
  const { visitor } = state.game;
  if (!visitor) return null;
  return (
    <button type="button" class="caller box row" onClick={actions.receive}>
      <TokenImage name={faceOf(visitor)} />
      <span>
        <b>{visitOf(visitor).name}</b>
        <small>Un navire attend ta réponse</small>
      </span>
    </button>
  );
}

const plural = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`;

/** What an answer brings, beyond goods. */
function extras(answer: Answer, result: Outcome): string[] {
  const out: string[] = [];
  if (result.citizens) out.push(`+${plural(result.citizens, "habitant", "habitants")}`);
  for (const [unit, n] of result.troops) {
    const { name, plural: many } = UNITS[unit];
    out.push(`+${plural(n, name, many).toLowerCase()}`);
  }
  if (result.renown) out.push(`renom +${result.renown}`);
  if (answer.later) out.push("une suite, plus tard");
  return out;
}

function Effects({ answer, result }: { answer: Answer; result: Outcome }) {
  const more = extras(answer, result);
  return (
    <span class="effects">
      {entries(result.give).length > 0 && (
        <span>
          <em>Tu donnes</em>
          <Price cost={result.give} missing={result.missing} />
        </span>
      )}
      {(entries(result.get).length > 0 || more.length > 0) && (
        <span>
          <em>Tu reçois</em>
          {entries(result.get).length > 0 && <Price cost={result.get} />}
          {more.length > 0 && <span>{more.join(", ")}</span>}
        </span>
      )}
    </span>
  );
}

export function Audience({ talk, state, e, actions }: Props & { talk: Talk; e: Economy }) {
  const visit = visitOf(talk.id);
  const { said } = talk;
  useEffect(
    () => document.querySelector<HTMLElement>(said ? ".audience .main" : ".audience .plain")?.focus(),
    [said !== null],
  );
  return (
    <div class="veil">
      <section class="audience box" role="dialog" aria-modal="true" aria-label={visit.name}>
        <div class="who">
          <TokenImage name={faceOf(talk.id)} />
          <div>
            <h2>{visit.name}</h2>
            <p>{said ? said.answer.reply : visit.text}</p>
          </div>
        </div>
        <div class="body">
          {said ? (
            <>
              <Effects answer={said.answer} result={said.result} />
              <button type="button" class="act main" onClick={actions.dismiss}>
                Continuer
              </button>
            </>
          ) : (
            <>
              {visit.answers.map((answer, i) => {
                const result = outcome(state.game, answer, state.now);
                const lack = entries(result.missing).length > 0;
                return (
                  <button
                    key={answer.text}
                    type="button"
                    class="plain"
                    disabled={lack}
                    onClick={() => actions.answer(i)}
                  >
                    <b>{answer.text}</b>
                    <Effects answer={answer} result={result} />
                    {lack && <small class="reason">{shortText(result.missing, e.rates)}</small>}
                  </button>
                );
              })}
              <button type="button" class="later" onClick={actions.dismiss}>
                Faire patienter, le navire reste à l’ancre
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
