// Vlysy rámového čela podle profilu (STAV-nabytek-atyp „Skutečné tvary“ 2; profil dosud jen ve výpisu): x profilu
// od vnější hrany čela k výplni, y od zad k líci. Profil se protáhne na šířku vlysu a tloušťku čela jako profil
// hrany desky. Pokos = šikmý konec, tupý spoj = vodorovný vlys dosedá do tvaru svislého (protiprofil, čep
// v drážce). Výplň sahá do drážky, pokud ji profil má. Hrany profilu na líci a zádech = čáry pohledu.
import type { Vec3 } from '../covering/frame.ts';
import { intersectPolys, rect, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { ringPolygon } from '../profile/contour.ts';
import type { Contour } from '../profile/types.ts';
import type { LocalBox } from './frame.ts';
import { INFILL_GROOVE, type FrameFrontSpec } from './front-style-types.ts';
import { extrudeSection, type Loft } from './shape-pieces.ts';
import { fitSection, profileSection, sectionBox } from './shape-section.ts';

/** Hrana tvaru viděná ze strany `out` (před čelem / za ním). */
export interface Crease {
  readonly points: readonly Vec3[];
  readonly side: 'front' | 'back';
}

export interface FrameBar {
  readonly lofts: readonly Loft[];
  readonly creases: readonly Crease[];
}

export interface FrameProfile {
  /** Levý, pravý, spodní a horní vlys (pořadí kusů čela, front-style-pieces.ts). */
  readonly bars: readonly FrameBar[];
  /** O kolik výplň zasahuje do drážky svislých a vodorovných vlysů. */
  readonly groove: { readonly x: number; readonly z: number };
}

/** Od jakého lomu (°) je na profilu hrana; oblouk rozložený na dílky ji nemá. */
const EDGE_DEG = 15;
const EPS = 1e-6;

type At = (q: Vec2) => number;

const lerp = (p: Vec2, q: Vec2, y: number) => p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y);

/** Kam sahá profil směrem k výplni ve vrstvě y0–y1 bez vrcholů uvnitř (lineárně po tloušťce). */
function reachIn(s: PlanePolygon, y0: number, y1: number): At {
  const mid = (y0 + y1) / 2;
  let best: [Vec2, Vec2] | null = null;
  s.outer.forEach((p, i) => {
    const q = s.outer[(i + 1) % s.outer.length] as Vec2;
    if (p.y > mid === q.y > mid) return;
    if (!best || lerp(p, q, mid) > lerp(...best, mid)) best = [p, q];
  });
  const hit = best as [Vec2, Vec2] | null;
  return (v) => (hit ? lerp(...hit, v.y) : 0);
}

const levels = (s: PlanePolygon) => s.outer.map((p) => p.y);

/** Průřez rozdělený na vrstvy podle vrcholů obou profilů, každá se svým koncem v protikusu. */
function coped(own: PlanePolygon, other: PlanePolygon): { layer: PlanePolygon; reach: At }[] {
  const ys = [...levels(own), ...levels(other)].sort((a, b) => a - b).filter((y, i, l) => !i || y - (l[i - 1] as number) > 0.01); // prettier-ignore
  const { x0, x1 } = sectionBox(own);
  return ys.slice(1).flatMap((y1, i) => {
    const y0 = ys[i] as number;
    const reach = reachIn(other, y0, y1);
    const band = { outer: rect(x0 - 1, y0, x1 + 1, y1), holes: [] };
    return intersectPolys([own], [band]).map((layer) => ({ layer, reach }));
  });
}

/** Hrany profilu viditelné zepředu (největší y) nebo zezadu: vrcholy s lomem, které nic nepřekrývá. */
function edgePoints(ring: readonly Vec2[], front: boolean): Vec2[] {
  const { x0, x1 } = sectionBox({ outer: ring, holes: [] });
  const n = ring.length;
  const over = (p: Vec2) =>
    ring.some((a, i) => {
      const b = ring[(i + 1) % n] as Vec2;
      if (Math.min(a.x, b.x) > p.x - 0.01 || Math.max(a.x, b.x) < p.x + 0.01) return false;
      const y = a.y + ((b.y - a.y) * (p.x - a.x)) / (b.x - a.x);
      return front ? y > p.y + 0.01 : y < p.y - 0.01;
    });
  const bent = ring.filter((p, i) => {
    const [a, b] = [ring[(i - 1 + n) % n] as Vec2, ring[(i + 1) % n] as Vec2];
    const turn = Math.atan2(b.y - p.y, b.x - p.x) - Math.atan2(p.y - a.y, p.x - a.x);
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * (180 / Math.PI) > EDGE_DEG;
  });
  const seen = bent.filter((p) => p.x > x0 + 0.5 && p.x < x1 - 0.5 && !over(p));
  return seen.filter((p, i) => seen.findIndex((q) => Math.abs(q.x - p.x) < 0.5) === i);
}

interface Side {
  readonly section: PlanePolygon;
  readonly ring: readonly Vec2[];
  readonly to: (q: Vec2, along: number) => Vec3;
  /** Konce vlysu pro bod průřezu; `cope` = odečte se dosah svislého vlysu. */
  readonly ends: readonly [At, At];
}

function bar(s: Side, cope: PlanePolygon | null, width: number): FrameBar {
  const layers = cope ? coped(s.section, cope) : [{ layer: s.section, reach: () => width }];
  const end = (q: Vec2, e: 0 | 1, reach: At) => {
    const back = cope ? width - reach(q) : 0;
    return s.ends[e](q) + (e ? back : -back);
  };
  const lofts = layers.flatMap(({ layer, reach }) =>
    extrudeSection(layer, (q, e) => s.to(q, end(q, e, reach))),
  );
  const top = sectionBox(s.section).y1;
  const reachAt = (q: Vec2): At =>
    cope ? reachIn(cope, Math.max(0, q.y - EPS), Math.min(top, q.y + EPS)) : () => width;
  const creases = (['front', 'back'] as const).flatMap((side) =>
    edgePoints(s.ring, side === 'front').map((q) => ({
      side,
      points: ([0, 1] as const).map((e) => s.to(q, end(q, e, reachAt(q)))),
    })),
  );
  return { lofts, creases };
}

/** Hloubka drážky pro výplň tloušťky `t` uprostřed vlysu. */
function grooveOf(s: PlanePolygon, t: number): number {
  const k = sectionBox(s);
  const mid = (k.y0 + k.y1) / 2;
  const strip = { outer: rect(k.x0 - 1, mid - t / 2 + 0.01, k.x1 + 1, mid + t / 2 - 0.01), holes: [] };
  const xs = intersectPolys([s], [strip]).flatMap((p) => p.outer.map((q) => q.x));
  return xs.length ? Math.min(INFILL_GROOVE, Math.max(0, k.x1 - Math.max(...xs))) : 0;
}

/** Rám čela `k` z profilu `c`; null = profil na šířku vlysů nebo tloušťku čela nejde (kreslí se obdélník). */
export function frameProfile(k: LocalBox, f: FrameFrontSpec, c: Contour): FrameProfile | null {
  if (c.points.length < 2) return null;
  const raw = profileSection(c);
  const fine = { outer: ringPolygon(c), holes: [] };
  const [stile, rail] = [fitSection(raw, f.stile, k.dy), fitSection(raw, f.rail, k.dy)];
  const [stileRing, railRing] = [fitSection(fine, f.stile, k.dy), fitSection(fine, f.rail, k.dy)];
  if (!stile || !rail || !stileRing || !railRing) return null;
  const [x0, x1, z0, z1, yb] = [k.x, k.x + k.dx, k.z, k.z + k.dz, k.y + k.dy];
  const miter = f.joint === 'miter';
  const [up, across] = miter ? [f.rail / f.stile, f.stile / f.rail] : [0, 0];
  const own = miter ? 0 : f.stile;
  const vert: readonly [At, At] = [(q) => z0 + q.x * up, (q) => z1 - q.x * up];
  const horiz: readonly [At, At] = [(q) => x0 + own + q.x * across, (q) => x1 - own - q.x * across];
  const s = { section: stile, ring: stileRing.outer, ends: vert };
  const r = { section: rail, ring: railRing.outer, ends: horiz };
  const cope = miter ? null : stile;
  return {
    bars: [
      bar({ ...s, to: (q, t) => ({ x: x0 + q.x, y: yb - q.y, z: t }) }, null, f.stile),
      bar({ ...s, to: (q, t) => ({ x: x1 - q.x, y: yb - q.y, z: t }) }, null, f.stile),
      bar({ ...r, to: (q, t) => ({ x: t, y: yb - q.y, z: z0 + q.x }) }, cope, f.stile),
      bar({ ...r, to: (q, t) => ({ x: t, y: yb - q.y, z: z1 - q.x }) }, cope, f.stile),
    ],
    groove: { x: grooveOf(stile, f.infill.thickness), z: grooveOf(rail, f.infill.thickness) },
  };
}
