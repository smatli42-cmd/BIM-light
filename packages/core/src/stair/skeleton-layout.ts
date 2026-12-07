// Adaptér kostra → dnešní rozvržení `StairLayout` (rozhodl Code, STAV-schodiste 68): řez, 3D, IFC, zábradlí,
// otvor ve stropě a kresba půdorysu čtou ramena, podesty a stupně jako dosud; vstupem je ale kostra ze stopy.
// Rameno nese navíc svou šířku, průměrné b a h (ramena se po úpravě stopy můžou lišit). Osa: u stopy z čáry
// osa zadané čáry (jako dosud), jinak osa spočítaná ze zón.
import { cross, dot, mid, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { StairLayout, StairRun } from './layout.ts';
import { skeletonCenter } from './skeleton-landing.ts';
import type { SkeletonFlight, StairSkeleton } from './skeleton-types.ts';

/** První úsek osy, na kterém rameno začíná (od úseku `from`), nebo −1. */
function segmentOf(center: readonly Vec2[], f: SkeletonFlight, from: number): number {
  for (let i = from; i < center.length - 1; i++) {
    const [a, b] = [center[i] as Vec2, center[i + 1] as Vec2];
    const d = norm(sub(b, a));
    const t = dot(sub(f.start, a), d);
    if (
      dot(d, f.dir) > 0.999 &&
      Math.abs(cross(d, sub(f.start, a))) < 1 &&
      t > -1 &&
      t < dot(sub(b, a), d) + 1
    )
      return i;
  }
  return -1;
}

const endOf = (f: SkeletonFlight): Vec2 => mid(...(f.edges[f.edges.length - 1] as [Vec2, Vec2]));

const runOf = (f: SkeletonFlight, segment: number): StairRun => ({
  index: f.index,
  segment,
  start: f.start,
  dir: f.dir,
  treads: f.treads,
  risers: f.risers,
  zStart: f.zStart,
  zEnd: f.zEnd,
  width: f.width,
  going: f.going,
  rise: f.rise,
  winders: f.winders,
  edges: f.edges,
  left: f.left,
  right: f.right,
  walk: f.walk,
  narrowest: f.narrowest,
  ...(f.arc ? { arc: f.arc } : {}),
});

/** Rozvržení pro dnešní odběratele a osa schodiště; `lineCenter` = osa zadané čáry (stopa z čáry). */
export function skeletonLayout(
  sk: StairSkeleton,
  lineCenter: readonly Vec2[] | null,
): { layout: StairLayout; center: readonly Vec2[] } {
  let center: readonly Vec2[] | null = lineCenter;
  let segments: number[] = [];
  if (center) {
    let from = 0;
    for (const f of sk.flights) {
      const i = segmentOf(center, f, from);
      segments.push(i);
      from = Math.max(from, i);
    }
    if (segments.includes(-1)) center = null;
  }
  if (!center) ({ center, segments } = skeletonCenter(sk.flights, sk.landings));
  const runs = sk.flights.map((f, i) => runOf(f, segments[i] as number));
  // Čára delší / kratší než stupně: jen u stopy z čáry (nástroj hlásí „Chybí“).
  let [overflow, spare] = [0, 0];
  const last = sk.flights[sk.flights.length - 1];
  if (lineCenter && center === lineCenter && last) {
    const n = center.length;
    const d = norm(sub(center[n - 1] as Vec2, center[n - 2] as Vec2));
    const e = dot(sub(endOf(last), center[n - 1] as Vec2), d);
    // Pár cm přes konec čáry je tětiva v obloucích (E8, U až ~20 mm), ne chybějící stupeň (kontrola K1c: mez
    // pevně 25 mm, ne čtvrtina b).
    if (e > Math.max(0.5, Math.min(25, 0.25 * last.going)) && last.going > 0) overflow = e / last.going;
    if (e < -0.5) spare = -e;
  }
  return {
    center,
    layout: {
      runs,
      landings: sk.landings.map((l) => ({ outline: l.outline, z: l.z })),
      treads: sk.steps.flatMap((s) =>
        s.outline ? [{ run: s.flight, number: s.number, outline: s.outline, z: s.z }] : [],
      ),
      overflow,
      spare,
    },
  };
}
