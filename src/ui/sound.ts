/** Sounds of the interface, synthesised: struck wood, chisel on stone, plucked lyre. */

const KEY = "cyclades.sound";
let context: AudioContext | null = null;
let on = localStorage.getItem(KEY) !== "off";

export const soundOn = (): boolean => on;
export function setSound(value: boolean): void {
  on = value;
  localStorage.setItem(KEY, value ? "on" : "off");
}

/** The browser only allows sound after a gesture: the context is born on the first one. */
function audio(): AudioContext | null {
  if (!on || !navigator.userActivation.hasBeenActive) return null;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}

function tone(
  ctx: AudioContext,
  type: OscillatorType,
  hz: number,
  at: number,
  length: number,
  volume: number,
  fall = 1,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(hz * fall, t + length);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length);
}

const pluck = (ctx: AudioContext, hz: number, at: number, volume = 0.09): void => {
  tone(ctx, "triangle", hz, at, 1.1, volume);
  tone(ctx, "sine", hz * 2, at, 0.5, volume * 0.35);
};

const SOUNDS = {
  tap: (ctx: AudioContext) => tone(ctx, "sine", 230, 0, 0.09, 0.16, 0.55),
  tick: (ctx: AudioContext) => tone(ctx, "triangle", 520, 0, 0.04, 0.05, 0.8),
  build(ctx: AudioContext) {
    for (const [i, hz] of [1900, 2150, 1800].entries()) {
      tone(ctx, "triangle", hz, i * 0.13, 0.07, 0.07, 0.7);
      tone(ctx, "sine", 170, i * 0.13, 0.1, 0.14, 0.6);
    }
  },
  cancel: (ctx: AudioContext) => tone(ctx, "sine", 260, 0, 0.22, 0.13, 0.45),
  done(ctx: AudioContext) {
    for (const [i, hz] of [293.7, 349.2, 440, 587.3, 698.5].entries()) pluck(ctx, hz, i * 0.09);
  },
};

export function play(name: keyof typeof SOUNDS): void {
  const ctx = audio();
  if (ctx) SOUNDS[name](ctx);
}
