// Napojení navazujících čar 2D kresby (pokyn uživatele 2026-12-15, standard-rucni-kresleni 2.17): dvě
// samostatné čáry / oblouky se stejným perem, barvou a typem čáry, jejichž konce se potkají v jednom bodě,
// se kreslí jako jedna lomená čára – roh je ostrý (spoj „miter“ vykreslení), ne dva ploché konce se zubem.
// Volné konce zůstanou ploché. Jen pro kreslení: model se nemění (položky zůstanou samostatné).
import type { Vec2 } from '../geometry/index.ts';
import type { Primitive } from './primitives.ts';

type Line = Extract<Primitive, { kind: 'line' }>;

/** Tolerance shody konců (mm modelu / papíru). */
const TOL = 0.01;

const pointKey = (p: Vec2) => `${Math.round(p.x / TOL)},${Math.round(p.y / TOL)}`;
const strokeKey = (l: Line) => `${l.stroke.pen}|${l.stroke.color}|${l.stroke.lineType}`;
/** Role čar 2D kresby (drafting/draw.ts); stěny a jiné prvky mají vlastní napojení. */
export const DRAFT_LINE_ROLE = 'kresba 2D';
const isOpen = (p: Primitive): p is Line =>
  p.kind === 'line' && !p.closed && p.points.length >= 2 && p.source.role === DRAFT_LINE_ROLE;
const endKey = (l: Line, end: 0 | 1) =>
  `${strokeKey(l)}@${pointKey(end === 0 ? (l.points[0] as Vec2) : (l.points.at(-1) as Vec2))}`;

/** Spojí navazující otevřené čáry (konec na konec, právě dvě v bodě); ostatní primitiva beze změny. */
export function joinLinePrimitives(prims: readonly Primitive[]): Primitive[] {
  const ends = new Map<string, number[]>();
  prims.forEach((p, i) => {
    if (!isOpen(p)) return;
    for (const e of [0, 1] as const) ends.set(endKey(p, e), [...(ends.get(endKey(p, e)) ?? []), i]);
  });
  const used = new Set<number>();
  const out: Primitive[] = [];
  prims.forEach((p, i) => {
    if (used.has(i)) return;
    if (!isOpen(p)) return void out.push(p);
    used.add(i);
    out.push(chainFrom(prims, i, ends, used));
  });
  return out;
}

/** Další čára navazující na bod `key` (právě dvě čáry v bodě, druhá ještě nepoužitá). */
function partner(ends: Map<string, number[]>, key: string, self: number, used: Set<number>): number | null {
  const at = ends.get(key) ?? [];
  if (at.length !== 2) return null;
  const other = at[0] === self ? at[1] : at[0];
  return other !== undefined && other !== self && !used.has(other) ? other : null;
}

function chainFrom(
  prims: readonly Primitive[],
  i: number,
  ends: Map<string, number[]>,
  used: Set<number>,
): Line {
  const first = prims[i] as Line;
  let pts = [...first.points];
  for (const forward of [true, false]) {
    let last = i;
    for (;;) {
      const tip = forward ? (pts.at(-1) as Vec2) : (pts[0] as Vec2);
      const j = partner(ends, `${strokeKey(first)}@${pointKey(tip)}`, last, used);
      if (j === null) break;
      used.add(j);
      const q = prims[j] as Line;
      const fromStart = pointKey(q.points[0] as Vec2) === pointKey(tip);
      const seq = fromStart ? q.points : [...q.points].reverse();
      pts = forward ? [...pts, ...seq.slice(1)] : [...[...seq].reverse().slice(0, -1), ...pts];
      last = j;
    }
  }
  const loop = pts.length > 3 && pointKey(pts[0] as Vec2) === pointKey(pts.at(-1) as Vec2);
  return { ...first, points: loop ? pts.slice(0, -1) : pts, closed: loop };
}
