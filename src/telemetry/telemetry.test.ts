import { expect, it, vi } from "vite-plus/test";

vi.mock("@adrien-chinour/vigie", () => ({ createVigie: () => ({}), defineCatalog: (c: unknown) => c }));
const { watchFrames } = await import("./telemetry.ts");

it("reports the frame rate each minute, without the time spent hidden", () => {
  const report = vi.fn();
  const frame = watchFrames(report);
  let now = 0;
  const play = (seconds: number, fps: number): void => {
    for (let i = 0; i < seconds * fps; i++) frame((now += 1000 / fps));
  };
  play(40, 50);
  now += 3_600_000;
  expect(report).not.toHaveBeenCalled();
  play(21, 50);
  expect(report.mock.calls).toEqual([[50]]);
});
