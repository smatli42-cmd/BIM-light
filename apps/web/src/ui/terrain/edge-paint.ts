// Terénní hrany nad výkresem (maketa DX3): šedý podklad, zelená se známou výškou, červená čárkovaná bez výšky;
// kroužky vrcholů a jejich výšky.
import type { EdgeVertex, ResolvedEdge, Vec2 } from '@bim-light/core';
import type { Colours, DrawingLook } from './drawing-paint.ts';
import { toPx } from './drawing-paint.ts';
import { vertexText } from './edge-texts.ts';

/** Hrana a její vrcholy v souřadnicích výkresu. */
export interface DrawnLine {
  readonly r: ResolvedEdge;
  readonly at: readonly Vec2[];
  readonly foot: readonly Vec2[];
}
type Px = readonly [number, number];

const colourOf = (c: Colours, v: EdgeVertex) => (v.z === null ? c.bad : v.from === 'point' ? c.ok : c.moved);

function stroke(
  x: CanvasRenderingContext2D,
  a: Px,
  b: Px,
  colour: string,
  width: number,
  dash: number[] = [],
) {
  x.setLineDash(dash);
  [x.lineWidth, x.strokeStyle] = [width, colour];
  x.beginPath();
  x.moveTo(...a);
  x.lineTo(...b);
  x.stroke();
  x.setLineDash([]);
}

function run(x: CanvasRenderingContext2D, c: Colours, list: readonly EdgeVertex[], px: readonly Px[], quiet: boolean) {
  px.forEach((b, i) => i && stroke(x, px[i - 1] as Px, b, c.wide, 5));
  if (quiet) return;
  px.forEach((b, i) => {
    if (!i) return;
    const lost = list[i]?.z === null || list[i - 1]?.z === null;
    stroke(x, px[i - 1] as Px, b, lost ? c.bad : c.ok, 2.6, lost ? [5, 4] : []);
  });
  list.forEach((v, i) => {
    x.beginPath();
    x.arc(...(px[i] as Px), 5, 0, 7);
    x.fillStyle = v.from === 'point' ? c.ok : c.paper;
    x.fill();
    [x.lineWidth, x.strokeStyle] = [2, colourOf(c, v)];
    x.stroke();
  });
} // prettier-ignore

/** Popisky, které by se překryly, se vynechají. */
function labels(x: CanvasRenderingContext2D, c: Colours, list: readonly EdgeVertex[], px: readonly Px[], dy: number, taken: Px[]) {
  x.font = '600 12.5px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif';
  [x.textAlign, x.textBaseline] = ['center', 'alphabetic'];
  const lost = list.find((v) => v.z === null);
  list.forEach((v, i) => {
    if (v.z === null && v !== lost) return;
    const [px0, py0] = px[i] as Px;
    const at: Px = [px0, py0 + dy];
    if (taken.some((q) => Math.abs(q[0] - at[0]) < 38 && Math.abs(q[1] - at[1]) < 13)) return;
    taken.push(at);
    [x.lineWidth, x.strokeStyle, x.fillStyle] = [3.5, c.paper, colourOf(c, v)];
    x.strokeText(vertexText(v), ...at);
    x.fillText(vertexText(v), ...at);
  });
} // prettier-ignore

export function paintEdges(x: CanvasRenderingContext2D, l: DrawingLook, c: Colours, lines: readonly DrawnLine[], crossings: readonly Vec2[]) {
  const taken: Px[] = [];
  const all = lines.map((d) => ({ d, px: d.at.map((p) => toPx(l, p)), foot: d.foot.map((p) => toPx(l, p)) }));
  for (const { d, px, foot } of all) {
    const quiet = d.r.state === 'off' || d.r.state === 'few';
    if (foot.length) run(x, c, d.r.foot, foot, quiet);
    run(x, c, d.r.vertices, px, quiet);
  }
  // Horní hrana má výšky nad čarou, další pod ní.
  all.forEach(({ d, px }, i) => d.r.state !== 'off' && labels(x, c, d.r.vertices, px, i ? 24 : -13, taken));
  for (const p of crossings) {
    x.beginPath();
    x.arc(...toPx(l, p), 13, 0, 7);
    [x.lineWidth, x.strokeStyle] = [2.5, c.unsure];
    x.stroke();
  }
} // prettier-ignore

/** Hrana pod kurzorem; dál než 9 px žádná. */
export function edgeAt(l: DrawingLook, lines: readonly DrawnLine[], x: number, y: number): string | null {
  let best: { d: number; id: string | null } = { d: 9, id: null };
  for (const { r, at } of lines)
    at.forEach((p, i) => {
      if (!i) return;
      const [a, b] = [toPx(l, at[i - 1] as Vec2), toPx(l, p)];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      const d = Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k);
      if (d < best.d) best = { d, id: r.line.id };
    });
  return best.id;
} // prettier-ignore
