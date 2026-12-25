// Napojení pasů v půdorysu (docs/maketa-zaklady.md, E2): roh, T styk a volný konec ze stejného výpočtu jako výkres.
import { FOOTING_SAMPLE, footingSample, footingTypePlan, type PlanePolygon } from '@bim-light/core';
import { dim, f1, mm, path } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { note, wave } from '../layer-picture/notes.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture, type Mapper } from '../window-picture/base.ts';
import { overKey, partKey, widthKey, type FootingPicture } from './keys.ts';

const { host, end, tee, side } = FOOTING_SAMPLE;
const HALF = host / 2;

const ringsD = (shapes: readonly PlanePolygon[], map: Mapper): string =>
  shapes
    .flatMap((s) => [s.outer, ...s.holes])
    .map((r) => `${path(r.map((q): P2 => map(q.x, q.y)))}Z`)
    .join('');

/** Nosná vrstva zdí vzoru: roh vlevo dole, T uprostřed, volný konec vpravo. */
const WALL: readonly P2[] = [
  ...([
    [-HALF, -HALF],
    [end, -HALF],
    [end, HALF],
    [tee + HALF, HALF],
    [tee + HALF, side],
  ] as const),
  ...([
    [tee - HALF, side],
    [tee - HALF, HALF],
    [HALF, HALF],
    [HALF, side],
    [-HALF, side],
  ] as const),
];

interface Edges {
  readonly left: number;
  readonly right: number;
  readonly low: number;
  readonly far: number;
}

function edges(shapes: readonly PlanePolygon[]): Edges {
  const pts = shapes.flatMap((s) => s.outer);
  const top = pts.filter((p) => p.y > side - 1 && p.x < tee / 2).map((p) => p.x);
  return {
    left: Math.min(-HALF, ...top),
    right: Math.max(HALF, ...top),
    low: Math.min(-HALF, ...pts.map((p) => p.y)),
    far: Math.max(end, ...pts.map((p) => p.x)),
  };
}

function mapper(e: Edges, { w, h }: StageSize): Mapper {
  const [wide, tall] = [e.far - e.left, side - e.low];
  const s = Math.min((w - 150) / (wide + 150), (h - 130) / tall);
  const [ox, oy] = [(w - wide * s) / 2 - e.left * s, (h + tall * s) / 2 - 12 + e.low * s];
  return (x, y) => [ox + x * s, oy - y * s];
}

const circle = (p: P2, r: number) =>
  `<circle class="wk opt" cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(r)}"/>`;

export function planPicture({ m, t }: FootingPicture, z: StageSize): string {
  const plan = footingTypePlan(footingSample(m, t));
  const e = edges(plan.outline);
  const map = mapper(e, z);
  const base = t.parts.length - 1;
  const px = (n: number) => map(n, 0)[0] - map(0, 0)[0];
  const down = (x: number, d: number): P2 => [map(x, 0)[0], map(0, e.low)[1] + d];
  const axes = plan.axes
    .flatMap((a) => (a.kind === 'line' ? [path([map(a.start.x, a.start.y), map(a.end.x, a.end.y)])] : []))
    .join('');
  const upper = plan.upper
    .filter((u) => t.parts[u.layer]?.formwork !== true)
    .map((u) => `<path class="ll" data-d="${partKey(u.layer)}" d="${ringsD(u.shapes, map)}"/>`)
    .join('');
  const slopes = plan.slopes
    .map(({ layer, line: [a, b] }) => {
      const d = path([map(a.x, a.y), map(b.x, b.y)]);
      return `<path class="ll" data-d="${partKey(layer)}" d="${d}"/>`;
    })
    .join('');
  const cut = (x0: number, x1: number) => wave(map(x0 - 40, side), map(x1 + 40, side));
  const d = map(0, HALF)[1];
  const body =
    `<path class="m sa" data-d="${partKey(base)} ${widthKey(base)}" d="${ringsD(plan.outline, map)}"/>` +
    upper +
    slopes +
    `<path class="en" d="${path(WALL.map((p) => map(p[0], p[1])))}Z"/>` +
    `<g data-d="join">${circle(map(0, 0), px(430))}${circle(map(tee, 0), px(430))}</g>` +
    `<g data-d="ax"><path class="sy ft-ax" d="${axes}"/></g>` +
    cut(e.left, e.right) +
    cut(tee + e.left, tee + e.right) +
    (e.far > end
      ? dim(down(end, 22), down(e.far, 22), mm(e.far - end), {
          k: 'end',
          side: 9,
          ext: [[map(end, -HALF), down(end, 26)]],
        })
      : '') +
    dim(map(e.left, 1500), map(e.right, 1500), mm(e.right - e.left), {
      k: `${widthKey(base)} ${overKey(base)}`,
      at: [map(e.right, 0)[0] + 20, map(0, 1500)[1]],
      result: true,
    }) +
    note(down(0, 20), 'roh') +
    note(down(tee, 20), 'T styk') +
    note([map((end + e.far) / 2, 0)[0], Math.min(d, map(0, -e.low)[1]) - 14], 'volný konec') +
    note(map(tee / 2, side - 150), 'šedě nosná vrstva stěny');
  return picture(z.w, z.h, body, { label: 'Napojení pasů v půdorysu', cls: 'lp mp ft' });
}
