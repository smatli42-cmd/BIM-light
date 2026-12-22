// Zábradlí na schodech (docs/maketa-editor-typu-ostatni.md 2.5): vzorové rameno i sloupky na stupních spočítá jádro
// (railingStairCut), výška madla se měří od přední hrany stupně.
import { railingStairCut, type RailBar, type RailingStairCut, type RailingType } from '@bim-light/core';
import { dim, f1, mm, path, poly } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import type { StageSize } from '../type-editor/shell/types.ts';
import { picture } from '../window-picture/base.ts';
import { group, halo, quad, upright } from './shapes.ts';

type At = (x: number, z: number) => P2;
/** Kus horní podlahy za posledním stupněm. */
const LANDING = 200;

/** Obrys ramene: stupně nahoře, deska dole. */
function flight({ tread, riser, treads }: RailingStairCut, at: At): string {
  const steps: P2[] = [at(-60, 0), at(0, 0)];
  for (let i = 0; i <= treads; i++)
    steps.push(at(i * tread, (i + 1) * riser), at((i + 1) * tread, (i + 1) * riser));
  steps.pop();
  const end = treads * tread + LANDING;
  const top = (treads + 1) * riser;
  return poly('env', [...steps, at(end, top), at(end, top - 230), at(250, -40), at(-60, -210)]);
}

/** Svislý prut nahoře seříznutý podle madla. */
function stick(b: RailBar, at: At, s: number, min: number): string {
  const half = Math.max(b.w * s, min) / 2;
  const cut = half * (b.slope ?? 0);
  const [[x, y0], [, y1]] = [at(b.a.x, b.a.z), at(b.b.x, b.b.z)];
  return poly('m2', [
    [x - half, y0],
    [x + half, y0],
    [x + half, y1 - cut],
    [x - half, y1 + cut],
  ]);
}

function infill(c: RailingStairCut, at: At, s: number): string {
  const bars = c.parts.bars
    .filter((b) => b.kind === 'bar' || b.kind === 'cable')
    .map((b) =>
      upright(b)
        ? stick(b, at, s, 1.6)
        : `<path class="cbl" d="${path([at(b.a.x, b.a.z), at(b.b.x, b.b.z)])}"/>`,
    );
  const panels = c.parts.panels.map((p) =>
    poly(
      p.kind === 'glass' ? 'gls' : 'm2',
      p.quad.map((q) => at(q.x, q.z)),
    ),
  );
  return [...bars, ...panels].join('');
}

function dims(c: RailingStairCut, posts: readonly RailBar[], t: RailingType, at: At): string {
  const post = posts[Math.min(1, posts.length - 1)];
  const [first] = c.parts.rail;
  const start = c.parts.rail.at(t.end === 'down' && t.extensionStart > 0 ? 1 : 0) ?? first;
  let out = '';
  if (post) {
    const k = Math.floor(post.a.x / c.tread);
    const [front, z] = [k * c.tread, (k + 1) * c.riser];
    const low = at(0, z)[1] + 16;
    out += dim([at(front, 0)[0], low], [at(post.a.x, 0)[0], low], '', { k: 'step' });
    const tall = { k: 'hgt', side: -10, result: true };
    out += halo(dim(at(front, z), at(front, z + c.height), mm(c.height), tall));
  }
  if (start && t.extensionStart > 1) {
    const [x, y] = at(start.x, start.z);
    const x1 = at(start.x + t.extensionStart, 0)[0];
    out += dim([x, y - 22], [x1, y - 22], mm(t.extensionStart), { k: 'ovs', side: -9 });
  }
  return out;
}

export function stairPicture(t: RailingType, { w, h }: StageSize): string {
  const c = railingStairCut(t);
  const { rail, bars } = c.parts;
  const xs = [...rail.map((p) => p.x), -60, c.treads * c.tread + LANDING];
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const high = (c.treads + 1) * c.riser + c.height;
  const s = Math.min((w - 90) / (x1 - x0), (h - 70) / (high + 230));
  const at: At = (x, z) => [(w - (x1 - x0) * s) / 2 + (x - x0) * s, h - 30 - (z + 230) * s];
  const posts = bars.filter((b) => b.kind === 'post').sort((a, b) => a.a.x - b.a.x);
  const foot = (b: RailBar) => {
    const [x, y] = at(b.a.x, b.a.z);
    const half = Math.max(b.w * s, 5) * 1.1;
    return quad('m2', [x - half, y - 3], [x + half, y]);
  };
  const line = `<path class="rl" style="stroke-width:${f1(Math.max(t.topRail.depth * s, 6))}" d="${path(rail.map((p) => at(p.x, p.z)))}"/>`;
  const body =
    flight(c, at) +
    group('fill', infill(c, at, s)) +
    group(
      'post step',
      posts.map((b) => stick(b, at, s, 5) + (t.posts.mount === 'top' ? foot(b) : '')).join(''),
    ) +
    group('rail ovs ove endk', line) +
    dims(c, posts, t, at);
  return picture(w, h, body, { label: 'Zábradlí na schodech', cls: 'lp mp' });
}
