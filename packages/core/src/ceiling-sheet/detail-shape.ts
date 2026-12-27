// Detail kaslíku na výkrese podhledů (P6): kudy vede jeho řez, jaký kus stropu ukáže a kde má kótované body. Počítá se
// z nejdelšího úseku hrany daného tvaru, takže detail jde za podhledem sám.
import { profiledRuns, type ProfiledRun } from '../ceiling/edge-bodies.ts';
import { chainLength } from '../ceiling/edge-chain.ts';
import type { AnyEdgeKind } from '../ceiling/edge-types.ts';
import { solvedCeilings } from '../ceiling/solve.ts';
import { dist, dot, mul, add, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { SectionRange } from '../section/types.ts';

/** Tvary, které mají na výkrese vlastní detail (kaslíky); rovné čelo, spára ani lišta ho nemají. */
const BOXES: readonly AnyEdgeKind[] = ['led', 'floating', 'curtain', 'curtainLed', 'ledWall'];

/** Kolik podhledu a stropu je kolem kaslíku vidět (mm). */
const AROUND = 200;
/** O kolik je řez detailu větší než jeho výřez na listu: konce desek a stěn se neuzavřou čarou (mm). */
export const DETAIL_MORE = 300;
const BELOW = 170;
const ABOVE = 100;

export interface DetailShape {
  readonly points: readonly [Vec2, Vec2];
  readonly range: SectionRange;
  /** Poloha viditelné hrany a zadní strany kaslíku po výkrese (mm od začátku čáry). */
  readonly edge: number;
  readonly back: number;
  /** Spodní líc, horní hrana lemu a vyšší podhled nebo strop nad ±0,000 (mm). */
  readonly low: number;
  readonly lip: number;
  readonly high: number;
  /** Kaslík u stěny: zadní stranu tvoří stěna. */
  readonly wall: boolean;
  /** Místo detailu v půdorysu. */
  readonly at: Vec2;
}

interface Found {
  readonly run: ProfiledRun;
  readonly length: number;
  /** Spodní líc nosné desky (mm nad ±0,000). */
  readonly structure: number;
}

/** Nejdelší úsek každého kaslíku na podlaží, kaslíky mezi výškami první, pak u stěn. */
export function boxRuns(m: Model, storeyId: Id): ReadonlyMap<Id, Found> {
  const out = new Map<Id, Found>();
  for (const s of solvedCeilings(m)) {
    if (s.ceiling.storeyId !== storeyId || s.ceiling.variant.kind !== 'main') continue;
    for (const run of profiledRuns(m, s)) {
      const { type, place } = run.run;
      if (place !== 'edge' || !BOXES.includes(type.kind)) continue;
      const length = chainLength(run.run.chain);
      if (length > (out.get(type.id)?.length ?? 0) + 1)
        out.set(type.id, { run, length, structure: s.structure });
    }
  }
  const types = Object.keys(m.ceilingEdgeTypes);
  const rank = (id: Id) =>
    BOXES.indexOf(m.ceilingEdgeTypes[id]?.kind ?? 'led') * types.length + types.indexOf(id);
  return new Map([...out].sort(([a], [b]) => rank(a) - rank(b)));
}

/** Horní hrana lemu nad spodním lícem; kaslík bez lemu má jen desku. */
function lipOf({ profile }: ProfiledRun): number {
  const tops = profile.parts.flatMap((p) =>
    p.role === 'board' && !('points' in p) && p.x1 === 0 ? [p.z1] : [],
  );
  return tops.length ? Math.max(...tops) : 0;
}

export function shapeOf({ run: r, structure }: Found): DetailShape {
  const { run, profile } = r;
  const side = run.edges.reduce((best, e) => (dist(e.a, e.b) > dist(best.a, best.b) + 1 ? e : best));
  const d = norm(sub(side.b, side.a));
  // Plocha je vlevo od hrany, kladné x průřezu míří ven: k vyšší straně, u stěny ke stěně.
  const out = { x: d.y, y: -d.x };
  const mid = mul(add(side.a, side.b), 0.5);
  const back = run.wall ? (run.type.width ?? 0) : (profile.neck ?? 0);
  const around = AROUND + DETAIL_MORE;
  const [lo, hi] = [Math.min(0, back) - around, Math.max(0, back) + around];
  const at = (x: number): Vec2 => add(mid, mul(out, x));
  // Jako v předloze: nižší podhled vlevo, vyšší strana nebo stěna vpravo.
  const points: [Vec2, Vec2] = [at(lo), at(hi)];
  const u = (x: number) => dot(sub(at(x), points[0]), norm(sub(points[1], points[0])));
  return {
    points,
    range: {
      bottom: run.bottom - BELOW - DETAIL_MORE,
      top: Math.max(run.top, structure) + ABOVE + DETAIL_MORE,
    },
    edge: u(0),
    back: u(back),
    low: run.bottom,
    lip: run.bottom + (run.wall ? 0 : lipOf(r)),
    high: run.top,
    wall: !!run.wall,
    at: at(back / 2),
  };
}

/** Detail typu hrany `typeId` na podlaží pohledu; null = kaslík na podlaží není. */
export function detailShape(m: Model, d: { viewId: Id; typeId: Id }): DetailShape | null {
  const v = m.views[d.viewId];
  const found = v && boxRuns(m, v.storeyId).get(d.typeId);
  return found ? shapeOf(found) : null;
}
