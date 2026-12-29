// Hrany podhledu v půdorysu: kde se mění výška (čela mezi úrovněmi a volné okraje). Kreslí se čárkovaně a dá se za ně
// podhled vybrat; podhled v jedné výšce přes celou místnost v půdorysu žádnou čáru nemá.
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { foldLines } from './attic-parts.ts';
import { planLines, profiledRuns, type ProfiledRun } from './edge-bodies.ts';
import { ceilingEdges, type EdgeRun } from './edges.ts';
import { insidePolys, lerp, ringsOf, toSegment } from './segments.ts';
import { solvedCeiling, solvedCeilings, type CeilingSolved } from './solve.ts';
import { isSelectable } from '../view/selectable.ts';
import type { View } from '../view/types.ts';

/** Hrany spočítaného podhledu jako úsečky; u stěny žádná není. */
export const ceilingEdges2d = (m: Model, s: CeilingSolved): Vec2[][] =>
  ceilingEdges(m, s).map((e) => [e.a, e.b]);

export function ceilingEdgeLines(m: Model, id: Id): Vec2[][] {
  const s = solvedCeiling(m, id);
  return s ? ceilingEdges2d(m, s) : [];
}

const shapesOf = (s: CeilingSolved | null) => (s ? [...s.regions, ...s.slopes] : []);

/** Obrysy podhledu v půdorysu (zvýraznění výběru). */
export const ceilingOutlines = (m: Model, id: Id): Vec2[][] =>
  shapesOf(solvedCeiling(m, id))
    .flatMap((r) => ringsOf(r.polygons))
    .map((r) => [...r]);

/** Vzdálenost bodu od nejbližší čáry, kterou úsek v půdorysu kreslí: okraj, rub kaslíku i LED pásek. */
const toLines = (r: ProfiledRun, p: Vec2): number =>
  Math.min(
    ...planLines(r).flatMap(({ points, closed }) =>
      (closed ? [...points, ...points.slice(0, 1)] : points)
        .slice(1)
        .map((q, i, l) => toSegment(p, [(i ? l[i - 1] : points[0]) as Vec2, q])),
    ),
  );

/** Podhledy, jejichž čára leží u bodu (klik v půdorysu). */
export const ceilingEdgesAt = (m: Model, view: View, p: Vec2, tolerance: number): Id[] =>
  solvedCeilings(m)
    .filter((s) => isSelectable(m, view, s.ceiling.id))
    .filter(
      (s) =>
        profiledRuns(m, s).some((r) => toLines(r, p) <= tolerance) ||
        foldLines(m, s).some((e) => toSegment(p, e) <= tolerance),
    )
    .map((s) => s.ceiling.id);

/** Bod uprostřed délky úseku. */
export function runMiddle(r: EdgeRun): Vec2 {
  const half = r.edges.reduce((a, e) => a + dist(e.a, e.b), 0) / 2;
  let done = 0;
  for (const e of r.edges) {
    const l = dist(e.a, e.b);
    if (done + l >= half) return lerp(e.a, e.b, l ? (half - done) / l : 0);
    done += l;
  }
  return r.edges[0]?.a ?? { x: 0, y: 0 };
}

/** Čára úseku; uzavřený úsek (kruh, zaoblený ostrůvek) se vrací do začátku. */
export const runLine = (r: EdgeRun): Vec2[] => [
  ...r.edges.slice(0, 1).map((e) => e.a),
  ...r.edges.map((e) => e.b),
];

/** Úsek hrany nebo ukončení u stěny, jehož čára je nejblíž bodu, nejdál `tolerance` mm; u kaslíku i kdekoli v jeho pruhu. */
export function runAt(m: Model, s: CeilingSolved, p: Vec2, tolerance: number): EdgeRun | null {
  const near = profiledRuns(m, s)
    .map((r) => ({
      run: r.run,
      d: Math.min(toLines(r, p), ...r.run.edges.map((e) => toSegment(p, [e.a, e.b]))),
    }))
    .sort((a, b) => a.d - b.d);
  const inCove = insidePolys(p, s.plan) && !insidePolys(p, s.boards);
  const cove = inCove ? near.find((x) => x.run.wall && x.run.place === 'edge') : undefined;
  if (cove) return cove.run;
  const [best] = near;
  // Nad stěnou samotnou (mimo podhled) nic, tam se vybírá stěna.
  if (!best || best.d > tolerance || (best.run.wall && !insidePolys(p, s.plan))) return null;
  return best.run;
}

/** Podhledy nad bodem v pohledu (nástroj Podhled, informace o místnosti), nejnižší první. */
export const ceilingsOver = (m: Model, view: View, p: Vec2): Id[] =>
  solvedCeilings(m)
    .filter((s) => isSelectable(m, view, s.ceiling.id))
    .filter((s) => insidePolys(p, s.plan))
    .sort((a, b) => a.bottom - b.bottom)
    .map((s) => s.ceiling.id);

/** Úroveň podhledu nad bodem; null = bod mimo podhled. */
export const levelAt = (s: CeilingSolved, p: Vec2): Id | null =>
  s.levels.find((l) => insidePolys(p, l.plan))?.id ?? null;

/** Viditelný obrys úrovně v půdorysu. */
export const levelOutlines = (s: CeilingSolved, levelId: Id): Vec2[][] =>
  ringsOf(s.levels.find((l) => l.id === levelId)?.plan ?? []).map((r) => [...r]);
