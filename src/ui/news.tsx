import { useEffect } from "preact/hooks";
import { RELEASES, releaseDate } from "../data/changelog.ts";
import { Title } from "./parts.tsx";

/** French punctuation never starts a line. */
const unbroken = (text: string): string => text.replace(/ ([:;!?»])/g, "\u00a0$1").replaceAll("« ", "«\u00a0");

/** What changed for the player, version by version (CHANGELOG.md). */
export function News({ close }: { close: () => void }) {
  useEffect(() => document.querySelector<HTMLElement>(".releases .cross")?.focus(), []);
  return (
    <div
      class="veil"
      onKeyDown={(ev) => {
        if (ev.key !== "Escape") return;
        ev.stopPropagation();
        close();
      }}
    >
      <section class="releases box" role="dialog" aria-modal="true" aria-label="Nouveautés">
        <Title text="Nouveautés" close={close} />
        <div class="body">
          {RELEASES.filter((r) => r.items.length > 0).map((r) => (
            <article key={r.version ?? "pending"}>
              <h3>{r.version ? [r.version, r.title].filter(Boolean).join(" · ") : "À venir"}</h3>
              {r.date && <time dateTime={r.date}>{releaseDate(r.date)}</time>}
              <ul>
                {r.items.map((item) => (
                  <li key={item}>{unbroken(item)}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
