// Hrany mnohoúhelníků a jejich sousedé. Body blíž než `WELD` se „svaří“ do jednoho, hrany se rozdělí
// v cizích bodech, které na nich leží (T-vrchol). Pak má každá dílčí hrana nejvýš jednoho souseda
// se stejnými koncovými body – podle něj se rozhodne, jestli je to obrys, hranice vrstev, nebo nic.
import { dist, dot, sub, type Vec2 } from '../geometry/index.ts';
import { PointGrid } from '../geometry/point-grid.ts';
import { signedArea } from './half-plane.ts';

/** Tolerance svaření bodů (mm). */
export const WELD = 1e-3;
/**
 * Svaření bodů v řezu (mm): tělesa po odečítání mají body zaokrouhlené na tisíciny, u dlouhého domu i víc, otvor
 * vikýře ve střeše na desetiny. Hranice dvou vrstev se pak nesvařila a kreslila se jako silný obrys.
 */
export const CUT_WELD = 0.08;

/** Dílčí hrana mnohoúhelníku `owner` z bodu `ia` do `ib` (indexy svařených bodů). */
export interface SubEdge {
  readonly ia: number;
  readonly ib: number;
  readonly owner: number;
}

export interface EdgeSet {
  readonly points: readonly Vec2[];
  readonly edges: readonly SubEdge[];
}

class Welder {
  readonly points: Vec2[] = [];
  /** Sloupec → řádek → body (dvě úrovně s čísly místo textových klíčů: nejčastější krok napojení stěn). */
  private readonly grid = new Map<number, Map<number, number[]>>();
  constructor(private readonly weld: number) {}
  id(p: Vec2): number {
    const cx = Math.floor(p.x / this.weld);
    const cy = Math.floor(p.y / this.weld);
    for (let dx = -1; dx <= 1; dx++) {
      const column = this.grid.get(cx + dx);
      if (!column) continue;
      for (let dy = -1; dy <= 1; dy++)
        for (const i of column.get(cy + dy) ?? []) if (dist(this.points[i] as Vec2, p) <= this.weld) return i;
    }
    const i = this.points.push(p) - 1;
    const own = this.grid.get(cx) ?? new Map<number, number[]>();
    this.grid.set(cx, own);
    own.set(cy, [...(own.get(cy) ?? []), i]);
    return i;
  }
}

/** Body ležící uvnitř hrany a–b, seřazené od a. */
function splitPoints(pts: readonly Vec2[], grid: PointGrid, ia: number, ib: number, weld: number): number[] {
  const a = pts[ia] as Vec2;
  const b = pts[ib] as Vec2;
  const ab = sub(b, a);
  const l2 = dot(ab, ab);
  if (l2 < weld * weld) return [];
  const hits: [number, number][] = [];
  for (const c of grid.near(a, b)) {
    if (c === ia || c === ib) continue;
    const t = dot(sub(pts[c] as Vec2, a), ab) / l2;
    if (t <= 0 || t >= 1) continue;
    const q = { x: a.x + ab.x * t, y: a.y + ab.y * t };
    if (dist(q, pts[c] as Vec2) <= weld) hits.push([t, c]);
  }
  return hits.sort((x, y) => x[0] - y[0]).map((h) => h[1]);
}

/** Svaří body mnohoúhelníků (otočených proti směru hodin) a rozdělí hrany v T-vrcholech. */
export function subEdges(polys: readonly (readonly Vec2[])[], weld = WELD): EdgeSet {
  const w = new Welder(weld);
  const rings = polys.map((poly) => {
    const ccw = signedArea(poly) >= 0 ? poly : [...poly].reverse();
    const ids = ccw.map((p) => w.id(p)).filter((id, i, arr) => id !== arr[(i + arr.length - 1) % arr.length]);
    return ids.length >= 3 ? ids : [];
  });
  const grid = new PointGrid(w.points);
  const edges: SubEdge[] = [];
  rings.forEach((ids, owner) => {
    ids.forEach((ia, k) => {
      const ib = ids[(k + 1) % ids.length] as number;
      const chain = [ia, ...splitPoints(w.points, grid, ia, ib, weld), ib];
      for (let i = 0; i + 1 < chain.length; i++)
        edges.push({ ia: chain[i] as number, ib: chain[i + 1] as number, owner });
    });
  });
  return { points: w.points, edges };
}

/** Pro každou dílčí hranu index protější hrany (stejné body, jiný mnohoúhelník), nebo −1. */
export function neighbours(set: EdgeSet, accept: (a: number, b: number) => boolean = () => true): number[] {
  const byKey = new Map<string, number[]>();
  set.edges.forEach((e, i) => {
    const k = e.ia < e.ib ? `${e.ia}:${e.ib}` : `${e.ib}:${e.ia}`;
    byKey.set(k, [...(byKey.get(k) ?? []), i]);
  });
  return set.edges.map((e, i) => {
    const k = e.ia < e.ib ? `${e.ia}:${e.ib}` : `${e.ib}:${e.ia}`;
    const other = (byKey.get(k) ?? []).find((j) => j !== i && set.edges[j]?.owner !== e.owner);
    const o = other === undefined ? -1 : other;
    return o >= 0 && accept(e.owner, (set.edges[o] as SubEdge).owner) ? o : -1;
  });
}
