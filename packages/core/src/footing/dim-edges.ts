// Kóty k základům: stálé hrany pasu a patky (index se nemění ani po přidání dalších základů) – levý a pravý bok
// nejširší části, čela, osa a boky bednění. Boky jdou až ke koncům osy, takže kóta sedí i v rohu, kde pas končí pokosem.
import { dist, type Path, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { solvedFooting, type FootingSolved } from './foundation.ts';
import { padExtent } from './pads.ts';
import { mainWidth, ownWidth, partSpan } from './resolve.ts';
import type { FootingWidth } from './types.ts';

export const FOOTING_DIM_EDGES = 7;

type Edge = { readonly start: Vec2; readonly end: Vec2 };

/** Půl šířky nejširší části kolem osy (mm). */
function halfWidth(s: FootingSolved, axis: Path): number {
  if (s.pad) return padExtent(s.pad).width / 2;
  const w = mainWidth(s.type, s.hostWidth);
  const own = ownWidth(s.type, s.values, s.hostWidth, w);
  const base = { path: axis, width: s.hostWidth, outward: s.outward };
  const main = partSpan(w, own, base, s.values);
  return (main.hi - main.lo) / 2;
}

/** Boky ztraceného bednění od osy pasu (mm, doleva kladně); pas bez bednění je nemá. */
function formworkSides(s: FootingSolved): readonly [number, number] | null {
  const part = s.pad ? undefined : s.type.parts.find((p) => p.formwork);
  if (!part) return null;
  const base = { path: s.base, width: s.hostWidth, outward: s.outward };
  const span = (w: FootingWidth) => partSpan(w, ownWidth(s.type, s.values, s.hostWidth, w), base, s.values);
  const [own, main] = [span(part.width), span(mainWidth(s.type, s.hostWidth))];
  const axis = (main.lo + main.hi) / 2;
  return [own.hi - axis, own.lo - axis];
}

/** Hrana patky nebo přímého pasu, nebo null (obloukový pas, neplatný index). */
export function footingDimEdge(m: Model, id: Id, edge: number): Edge | null {
  const s = solvedFooting(m, id);
  const axis: Path | undefined = s?.axis;
  if (!s || axis?.kind !== 'line' || edge < 0 || edge >= FOOTING_DIM_EDGES) return null;
  const { start, end } = axis;
  const len = dist(start, end);
  if (len < 1) return null;
  const n = { x: -(end.y - start.y) / len, y: (end.x - start.x) / len };
  // Osa je v ose nejširší části dna; boky leží souměrně kolem ní.
  const half = halfWidth(s, axis);
  const at = (p: Vec2, k: number): Vec2 => ({ x: p.x + n.x * k, y: p.y + n.y * k });
  const edges: Edge[] = [
    { start: at(start, half), end: at(end, half) },
    { start: at(start, -half), end: at(end, -half) },
    { start: at(start, half), end: at(start, -half) },
    { start: at(end, half), end: at(end, -half) },
    { start, end },
    ...(formworkSides(s) ?? []).map((k) => ({ start: at(start, k), end: at(end, k) })),
  ];
  return edges[edge] ?? null;
}

export const footingDimEdges = (m: Model, id: Id): (Edge | null)[] =>
  Array.from({ length: FOOTING_DIM_EDGES }, (_, i) => footingDimEdge(m, id, i));
