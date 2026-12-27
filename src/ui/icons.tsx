import type { Resource } from "../data/balance.ts";

type IconName = Resource | "people" | "joy" | "menu";

const PATHS: Record<IconName, preact.JSX.Element> = {
  wood: (
    <>
      <rect x="2" y="12" width="20" height="8" rx="4" fill="#8a5a34" />
      <rect x="5" y="4" width="17" height="8" rx="4" fill="#a87345" />
      <circle cx="6" cy="16" r="2.6" fill="#e3bd87" />
      <circle cx="9" cy="8" r="2.6" fill="#e3bd87" />
    </>
  ),
  wine: (
    <>
      <path d="M9 2h6v4c4 2 5 5 5 8 0 5-4 8-8 8s-8-3-8-8c0-3 1-6 5-8z" fill="#b8623a" />
      <path d="M4.3 12h15.4a9 9 0 0 1 0 4H4.3a9 9 0 0 1 0-4z" fill="#5b3566" />
    </>
  ),
  gold: (
    <>
      <circle cx="12" cy="12" r="10" fill="#d0962a" />
      <circle cx="12" cy="12" r="7" fill="#efc35c" />
      <path d="M8 15h8M9 9h6M10 9v6M14 9v6" stroke="#a8741a" stroke-width="1.6" />
    </>
  ),
  science: (
    <>
      <path d="M5 3h12a3 3 0 0 1 3 3v12H8v3a3 3 0 0 1-3-3z" fill="#e2d2aa" />
      <path d="M8 18h14a3 3 0 0 1-3 3H8z" fill="#bfa873" />
      <path d="M9 8h7M9 12h7" stroke="#2467a8" stroke-width="1.8" />
    </>
  ),
  people: (
    <>
      <circle cx="12" cy="7" r="4.5" fill="#b9805a" />
      <path d="M4 22c0-6 3-9 8-9s8 3 8 9z" fill="#2467a8" />
    </>
  ),
  joy: (
    <>
      <circle cx="12" cy="12" r="10" fill="#efc35c" />
      <path d="M7 13c1 6 9 6 10 0z" fill="#7a3a24" />
      <circle cx="8.5" cy="9" r="1.5" fill="#7a3a24" />
      <circle cx="15.5" cy="9" r="1.5" fill="#7a3a24" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />,
};

export function Icon({ name }: { name: IconName }) {
  return (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
