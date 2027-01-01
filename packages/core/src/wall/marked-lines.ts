// Čára vrstvy zvolená ve skladbě (layered/marks.ts) mezi řezanými kusy: kreslí ji kus, který ji nese, jednou. Tenká
// vrstva (fólie) je jedna čára: druhá hrana se vynechá a podél obrysu nebo hranice jádra se čára neopakuje.
import type { Stroke } from '../drawing/primitives.ts';
import { norm, type Vec2 } from '../geometry/index.ts';
import { offSegments, type Seg } from '../geometry/off-segments.ts';
import type { EdgeSet, SubEdge } from '../junction/edges.ts';
import { carries, sideOf, type LayerMark } from '../layered/marks.ts';
import type { EdgeLine } from './cut-lines.ts';

interface Marked {
  readonly item: number;
  readonly mark?: LayerMark;
}
/** Kus a čára jeho prvku; vypnutá položka kresby = jako by skladba čáru neměla. */
type Side = readonly [piece: Marked, stroke: Stroke | null | undefined];
type Ends = readonly [Vec2, Vec2];

/** Vnější kolmice hrany a → b kusu obíhaného proti směru hodin. */
function outwardOf([a, b]: Ends): Vec2 {
  const d = norm({ x: b.x - a.x, y: b.y - a.y });
  return { x: d.y, y: -d.x };
}
const middle = ([a, b]: Ends): Vec2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const back = (n: Vec2): Vec2 => ({ x: -n.x, y: -n.y });

/**
 * Čára vrstvy na hraně kusu `p` proti `q`: undefined = žádná není, null = nakreslí ji soused. Přednost má kus s vlastní
 * čárou před kusem, který ji má od sousední vrstvy.
 */
export function markedLine(
  [p, a]: Side,
  [q, b]: Side,
  ends: Ends,
  emitter: boolean,
): EdgeLine | null | undefined {
  const [n, at] = [outwardOf(ends), middle(ends)];
  const own = p.item === q.item;
  const mine = p.mark && a ? carries(p.mark, own ? q.mark : null, n, at) : 0;
  const other = q.mark && b ? carries(q.mark, own ? p.mark : null, back(n), at) : 0;
  if (!mine && !other) return undefined;
  if (!a || mine < other || (mine === other && !emitter)) return null;
  const sheet = p.mark?.sheet ?? 0;
  return { role: 'čára vrstvy', stroke: a, ...(sheet ? { sheet } : {}) };
}

/** Druhá hrana tenké vrstvy s čarou (hranice vrstev ji nekreslí, byly by dvě čáry na sobě). */
export function sheetEdge(p: Side, q: Side, ends: () => Ends): boolean {
  const thin = ([{ mark }, stroke]: Side, flip: boolean) => {
    if (!mark?.sheet || !stroke) return false;
    const n = outwardOf(ends());
    return sideOf(mark, flip ? back(n) : n, middle(ends())) !== null;
  };
  return thin(p, false) || thin(q, true);
}

/** Hrany čáry tenké vrstvy bez částí, podél kterých do její tloušťky vede jiná silnější čára (`others`). */
export function clearOfOutline<T extends SubEdge>(
  set: EdgeSet,
  edges: readonly T[],
  others: readonly SubEdge[],
  sheet: number,
): { set: EdgeSet; edges: T[] } {
  const points = [...set.points];
  const seg = (e: SubEdge): Seg => [points[e.ia] as Vec2, points[e.ib] as Vec2];
  const lines = others.map(seg);
  const index = (q: Vec2, e: SubEdge) =>
    q === points[e.ia] ? e.ia : q === points[e.ib] ? e.ib : points.push(q) - 1;
  const left = edges.flatMap((e) => {
    const [a, b] = seg(e);
    return offSegments(a, b, lines, sheet + 0.05).map(([u, v]) => ({
      ...e,
      ia: index(u, e),
      ib: index(v, e),
    }));
  });
  return { set: { points, edges: set.edges }, edges: left };
}
