// Kóty půdorysu základů (návrh 3.10, maketa V1): řetěz s bedněním a celek nad domem, řetěz pasů a celek vlevo, řádek
// pod patkami a svislý řetěz k nim. Jen základy rovnoběžné s nejdelším pasem; ostatní se okótují ručně.
import { add, dot, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { OutlineRef } from '../dimension/types.ts';
import type { Model } from '../model/types.ts';
import { footingDimEdge } from './dim-edges.ts';
import type { FootingSolved } from './foundation.ts';

export interface FootingDimRow {
  readonly pairs: readonly (readonly [OutlineRef, OutlineRef])[];
  /** Bod, kterým prochází kótovací čára. */
  readonly point: Vec2;
}

/** Odstupy řad v mm na papíře. */
const FIRST = 10.5;
const TOTAL = 20;
const PADS = 8.5;

interface Edge {
  readonly ref: OutlineRef;
  /** Poloha napříč hranou a rozsah podél ní. */
  readonly at: number;
  readonly from: number;
  readonly to: number;
}

/** Hrany základů kolmé na směr `u`, seřazené; hrany ve stejné poloze jednou. */
function edgesAcross(m: Model, list: readonly FootingSolved[], u: Vec2, sides: readonly number[]): Edge[] {
  const v = { x: -u.y, y: u.x };
  const all = list.flatMap((s) =>
    sides.flatMap((edge): Edge[] => {
      const e = footingDimEdge(m, s.footing.id, edge);
      if (!e) return [];
      const d = sub(e.end, e.start);
      if (Math.abs(dot(d, u)) > 1) return [];
      const [a, b] = [dot(e.start, v), dot(e.end, v)];
      const ref: OutlineRef = { outline: 'footing', ownerId: s.footing.id, edge };
      return [{ ref, at: dot(e.start, u), from: Math.min(a, b), to: Math.max(a, b) }];
    }),
  );
  const out: Edge[] = [];
  for (const e of all.sort((a, b) => a.at - b.at))
    if (e.at - (out[out.length - 1]?.at ?? -Infinity) > 1) out.push(e);
  return out;
}

const chain = (edges: readonly Edge[]) =>
  edges.slice(1).map((e, i) => [(edges[i] as Edge).ref, e.ref] as const);

const row = (edges: readonly Edge[], point: Vec2): FootingDimRow[] =>
  edges.length > 1 ? [{ pairs: chain(edges), point }] : [];

const ends = (edges: readonly Edge[]) =>
  (edges.length > 2 ? [edges[0], edges[edges.length - 1]] : []) as Edge[];

/** Řady kót; `k` = měřítko (mm modelu na 1 mm papíru). */
export function planFootingDims(m: Model, list: readonly FootingSolved[], k: number): FootingDimRow[] {
  const strips = list.filter((s) => !s.pad && s.axis.kind === 'line');
  const pads = list.filter((s) => s.pad);
  const lengthOf = (s: FootingSolved) =>
    Math.hypot(s.axis.end.x - s.axis.start.x, s.axis.end.y - s.axis.start.y);
  const main = [...strips].sort((a, b) => lengthOf(b) - lengthOf(a))[0];
  if (!main) return [];
  const d = mul(sub(main.axis.end, main.axis.start), 1 / (lengthOf(main) || 1));
  // Směr x a y domu: podél nejdelšího pasu, vždy doprava a nahoru.
  const flat = Math.abs(d.x) >= Math.abs(d.y);
  const u = flat ? mul(d, Math.sign(d.x)) : mul({ x: d.y, y: -d.x }, Math.sign(d.y));
  const v = { x: -u.y, y: u.x };
  const at = (a: number, b: number) => add(mul(u, a), mul(v, b));

  // Řetěz podél nejdelšího pasu i s bedněním a hranami zkosení, druhý jen s okraji pasů.
  const outline = [0, 1];
  const withForms = [0, 1, 5, 6, 7, 8];
  const cols = edgesAcross(m, strips, u, flat ? withForms : outline);
  const rows = edgesAcross(m, strips, v, flat ? outline : withForms);
  const [left, right] = [edgesAcross(m, strips, u, outline)[0], edgesAcross(m, strips, u, outline).at(-1)];
  const [low, high] = [rows[0], rows.at(-1)];
  if (!left || !right || !low || !high) return [];
  const out = [
    ...row(cols, at(left.at, high.at + FIRST * k)),
    ...row(ends(cols), at(left.at, high.at + TOTAL * k)),
    ...row(rows, at(left.at - FIRST * k, low.at)),
    ...row(ends(rows), at(left.at - TOTAL * k, low.at)),
  ];
  return [...out, ...padRows(m, pads, { u, v, at, left, right, low, high, k })];
}

interface House {
  readonly u: Vec2;
  readonly v: Vec2;
  readonly at: (a: number, b: number) => Vec2;
  readonly left: Edge;
  readonly right: Edge;
  readonly low: Edge;
  readonly high: Edge;
  readonly k: number;
}

/** Boky a čela patky, u zkosené i její horní hrany. */
const SIDES = [0, 1, 2, 3, 7, 8, 9, 10];

/** Patky ve stejné řadě: vodorovně od okraje domu k okraji, svisle od nejbližšího okraje domu. */
function padRows(m: Model, pads: readonly FootingSolved[], h: House): FootingDimRow[] {
  const byRow = new Map<number, FootingSolved[]>();
  for (const s of pads) {
    const y = Math.round(dot(s.pad?.at ?? { x: 0, y: 0 }, h.v));
    byRow.set(y, [...(byRow.get(y) ?? []), s]);
  }
  return [...byRow].flatMap(([y, group]): FootingDimRow[] => {
    const xs = edgesAcross(m, group, h.u, SIDES);
    const ys = edgesAcross(m, group, h.v, SIDES);
    const [x0, y0, y1] = [xs[0], ys[0], ys.at(-1)];
    if (!x0 || !y0 || !y1) return [];
    const across = [h.left, ...xs, h.right]
      .sort((a, b) => a.at - b.at)
      .filter((e, i, all) => !i || e.at - (all[i - 1] as Edge).at > 1);
    const above = y > (h.low.at + h.high.at) / 2;
    const down = [above ? h.high : h.low, ...ys].sort((a, b) => a.at - b.at);
    const line = above ? y1.at + PADS * h.k : y0.at - PADS * h.k;
    return [...row(across, h.at(x0.at, line)), ...row(down, h.at(x0.at - PADS * h.k, y0.at))];
  });
}
