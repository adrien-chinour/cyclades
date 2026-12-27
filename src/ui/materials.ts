import { mulberry32, type Rng } from "../core/rng.ts";

/** Paints the marble and the painted wood of the interface once, and hands them to the stylesheet. */

type Draw = (g: CanvasRenderingContext2D, w: number, h: number, rng: Rng) => void;

/** Repeats `draw` around the tile so that what crosses an edge comes back on the other side. */
function wrapped(g: CanvasRenderingContext2D, w: number, h: number, draw: () => void): void {
  for (const x of [-w, 0, w])
    for (const y of [-h, 0, h]) {
      g.save();
      g.translate(x, y);
      draw();
      g.restore();
    }
}

const marble: Draw = (g, w, h, rng) => {
  g.fillStyle = "#f4efe5";
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const [x, y, r] = [rng() * w, rng() * h, 40 + rng() * 110];
    const tone = rng() < 0.55 ? "196, 190, 180" : "255, 253, 247";
    wrapped(g, w, h, () => {
      const cloud = g.createRadialGradient(x, y, 0, x, y, r);
      cloud.addColorStop(0, `rgba(${tone}, 0.2)`);
      cloud.addColorStop(1, `rgba(${tone}, 0)`);
      g.fillStyle = cloud;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  // Veins: broken lines drifting along one diagonal, each with a paler twin.
  for (let i = 0; i < 13; i++) {
    let [x, y] = [rng() * w, rng() * h];
    let angle = 0.5 + rng() * 0.5;
    const points: [number, number][] = [[x, y]];
    for (let k = 0; k < 16; k++) {
      angle += (rng() - 0.5) * 0.7;
      angle += (0.7 - angle) * 0.25;
      x += Math.cos(angle) * 22;
      y += Math.sin(angle) * 22;
      points.push([x, y]);
    }
    const strong = rng() < 0.35;
    wrapped(g, w, h, () => {
      for (const [width, alpha] of [
        [strong ? 7 : 4, 0.05],
        [strong ? 1.5 : 0.8, strong ? 0.24 : 0.17],
      ]) {
        g.lineWidth = width;
        g.strokeStyle = `rgba(116, 122, 130, ${alpha})`;
        g.beginPath();
        for (const [px, py] of points) g.lineTo(px, py);
        g.stroke();
      }
    });
  }
};

/** Boards seen lengthwise: grain, joints, and paint worn off along the edges. */
const wood =
  (paint: string, bare: string, wear: number): Draw =>
  (g, w, h, rng) => {
    g.fillStyle = paint;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const y = rng() * h;
      const turns = 1 + Math.floor(rng() * 3);
      const [phase, sway] = [rng() * 7, rng() * 2.4];
      g.strokeStyle =
        rng() < 0.6 ? `rgba(10, 16, 28, ${0.05 + rng() * 0.1})` : `rgba(255, 255, 255, ${0.03 + rng() * 0.06})`;
      g.lineWidth = 0.6 + rng() * 1.2;
      g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin((x / w) * Math.PI * 2 * turns + phase) * sway);
      g.stroke();
    }
    g.fillStyle = bare;
    for (let i = 0; i < wear; i++) {
      const nearEdge = rng() < 0.7;
      const y = nearEdge ? (rng() < 0.5 ? rng() * 5 : h - rng() * 5) : rng() * h;
      g.globalAlpha = 0.25 + rng() * 0.4;
      g.fillRect(rng() * w, y, 3 + rng() * 22, 0.6 + rng() * 1.3);
    }
    g.globalAlpha = 1;
    const joint = g.createLinearGradient(0, h - 4, 0, h);
    joint.addColorStop(0, "rgba(8, 14, 26, 0)");
    joint.addColorStop(1, "rgba(8, 14, 26, 0.55)");
    g.fillStyle = joint;
    g.fillRect(0, h - 4, w, 4);
    g.fillStyle = "rgba(255, 255, 255, 0.16)";
    g.fillRect(0, 0, w, 1.5);
  };

const TILES: Record<string, { w: number; h: number; draw: Draw }> = {
  marble: { w: 512, h: 512, draw: marble },
  "wood-blue": { w: 384, h: 64, draw: wood("#22609d", "#c9a274", 60) },
  "wood-red": { w: 384, h: 64, draw: wood("#a63a34", "#d9ad7a", 50) },
  "wood-green": { w: 384, h: 64, draw: wood("#456f36", "#c9b078", 40) },
  "wood-bare": { w: 384, h: 64, draw: wood("#b58453", "#e2c08e", 40) },
};

export function paintMaterials(): void {
  for (const [name, { w, h, draw }] of Object.entries(TILES)) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext("2d")!, w, h, mulberry32(name.length * 97));
    document.documentElement.style.setProperty(`--${name}`, `url(${canvas.toDataURL("image/webp", 0.9)})`);
  }
}
