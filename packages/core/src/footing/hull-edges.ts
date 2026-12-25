// Viditelné hrany zkosených základů (půdorys, 3D): hrany společného obrysu všech těles téhož materiálu, takže v rohu a v T
// není spára, ale úžlabí nebo nároží zkosení. Rovný bok, který po výšce pokračuje, čáru nemá.
import { insidePolygons } from '../covering/clip-line.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { cuts } from './edge-cuts.ts';
import { foundation, type FootingBody, type FootingSolved } from './foundation.ts';
import { loftAt, loftTop, type Loft } from './loft.ts';
import { mergedLofts } from './outline.ts';
import type { FootingPart } from './types.ts';

export interface HullEdge {
  readonly footingId: Id;
  readonly part: FootingPart;
  readonly a: Vec2;
  readonly b: Vec2;
  /** Výška začátku a konce (mm nad ±0,000). */
  readonly za: number;
  readonly zb: number;
}

/** Jak daleko od hrany se zkouší, čí je a co je za ní (mm). */
const SIDE = 0.5;
/** O kolik výš a níž se zkouší, jestli bok pokračuje ve stejném sklonu (mm), a s jakou vůlí. */
const DEEP = 4;
const SLACK = 0.1;
/** Menší zlom obrysu je tětiva oblouku (°). */
const CORNER = 12;

const next = (r: readonly Vec2[], i: number) => r[(i + 1) % r.length] as Vec2;
const ringsOf = (s: Loft['shape']) => s.flatMap((p) => [p.outer, ...p.holes]);

/** Jednotkový směr hrany a normála ven (obrys proti směru hodin, díry po směru). */
function facing(a: Vec2, b: Vec2): { n: Vec2; len: number } {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { n: { x: (b.y - a.y) / len, y: -(b.x - a.x) / len }, len };
}

class Hull {
  constructor(
    private readonly bodies: readonly FootingBody[],
    private readonly own: ReadonlySet<Id>,
  ) {}

  private at(z: number) {
    return this.bodies.filter((b) => b.z0 < z && b.z1 > z);
  }

  private inside(p: Vec2, z: number): FootingBody | undefined {
    return this.at(z).find((b) => insidePolygons(p, loftAt(b, z)));
  }

  private made(a: Vec2, b: Vec2, za: number, zb: number, by: FootingBody | undefined): HullEdge[] {
    if (!by || !this.own.has(by.footingId)) return [];
    return [{ footingId: by.footingId, part: by.part, a, b, za, zb }];
  }

  /**
   * Vodorovná hrana ve výšce `z`: `side` = 1 horní, −1 dolní hrana kusu, `out` = o kolik mm ven se bok posune na mm výšky
   * dolů. Dolní hranu, na kterou zespodu navazuje stejný obrys, kreslí kus pod ní.
   */
  private flat(a: Vec2, b: Vec2, z: number, side: 1 | -1, out: number): HullEdge[] {
    const { n, len } = facing(a, b);
    if (len < 0.5) return [];
    const point = (t: number, by = 0): Vec2 => ({
      x: a.x + (b.x - a.x) * t + n.x * by,
      y: a.y + (b.y - a.y) * t + n.y * by,
    });
    const beyond = z + side * 0.02;
    const other = this.at(beyond).flatMap((x) => ringsOf(loftAt(x, beyond)));
    const ts = cuts(a, b, other);
    const edgeAt = (t: number, h: number, by: number, slack: number) =>
      !!this.inside(point(t, by - slack), h) && !this.inside(point(t, by + slack), h);
    return ts.slice(1).flatMap((t1, i) => {
      const t0 = ts[i] as number;
      if ((t1 - t0) * len < 0.5) return [];
      const t = (t0 + t1) / 2;
      if (side < 0 && edgeAt(t, beyond, 0, 0.3)) return [];
      if (edgeAt(t, z + side * DEEP, -side * out * DEEP, SLACK)) return [];
      return this.made(point(t0), point(t1), z, z, this.inside(point(t, -SIDE), z - side * 0.02));
    });
  }

  /** Hrany jednoho kusu obrysu. */
  edges(l: Loft): HullEdge[] {
    const [low, high] = [ringsOf(l.shape), ringsOf(loftTop(l))];
    const h = l.z1 - l.z0;
    return low.flatMap((r, k) => {
      const t = high[k] ?? r;
      return r.flatMap((a, i): HullEdge[] => {
        const [b, c, d] = [next(r, i), next(t, i), t[i] as Vec2];
        const { n } = facing(a, b);
        const out = ((a.x - d.x) * n.x + (a.y - d.y) * n.y) / h;
        return [
          ...this.flat(a, b, l.z0, -1, out),
          ...this.flat(d, c, l.z1, 1, out),
          ...this.slant(r, t, i, l),
        ];
      });
    });
  }

  /** Hrana mezi dvěma boky: nároží, úžlabí nebo svislý roh. */
  private slant(r: readonly Vec2[], t: readonly Vec2[], i: number, l: Loft): HullEdge[] {
    const mid = r.map((p, k) => ({ x: (p.x + (t[k] as Vec2).x) / 2, y: (p.y + (t[k] as Vec2).y) / 2 }));
    const [o, p, q] = [mid[(i + r.length - 1) % r.length] as Vec2, mid[i] as Vec2, next(mid, i)];
    const turn = Math.atan2(
      (p.x - o.x) * (q.y - p.y) - (p.y - o.y) * (q.x - p.x),
      (p.x - o.x) * (q.x - p.x) + (p.y - o.y) * (q.y - p.y),
    );
    if (Math.abs(turn) < (CORNER * Math.PI) / 180) return [];
    const z = (l.z0 + l.z1) / 2;
    // Dovnitř od obou boků; v tupém koutu stačí jeden.
    const [m, k] = [facing(o, p).n, facing(p, q).n];
    const s = SIDE / Math.max(0.2, Math.hypot(m.x + k.x, m.y + k.y));
    const by = this.inside({ x: p.x - (m.x + k.x) * s, y: p.y - (m.y + k.y) * s }, z);
    return this.made(r[i] as Vec2, t[i] as Vec2, l.z0, l.z1, by);
  }
}

/** Hrany zkosených základů ze seznamu `list` podle základu; ostatní základy v mapě nejsou. `net` = i s prostupy. */
export function hullEdgesOf(
  list: readonly FootingSolved[],
  net: boolean,
): ReadonlyMap<Id, readonly HullEdge[]> {
  // Zkosený bok má základ vlastní, nebo na něj navazuje.
  const own = new Set(list.flatMap((s) => (s.bodies.some((b) => b.top) ? [s.footing.id] : [])));
  const out = new Map<Id, HullEdge[]>([...own].map((id) => [id, []]));
  if (!own.size) return out;
  // Bouraný a nový základ stojí na sobě nezávisle, společný obrys nemají.
  const all = list.flatMap((s) =>
    (net ? s.net : s.bodies).map((body) => ({
      body,
      key: `${body.part.materialId}|${s.footing.status === 'demolished'}`,
    })),
  );
  for (const key of new Set(all.map((x) => x.key))) {
    const bodies = all.filter((x) => x.key === key).map((x) => x.body);
    const hull = new Hull(bodies, own);
    const zs = [...new Set(bodies.flatMap((b) => [b.z0, b.z1]))].sort((a, b) => a - b);
    for (const [i, z1] of zs.slice(1).entries()) {
      const z0 = zs[i] as number;
      const at = bodies.filter((b) => b.z0 < z1 && b.z1 > z0);
      if (!at.some((b) => own.has(b.footingId))) continue;
      for (const l of mergedLofts(at, z0, z1)) for (const e of hull.edges(l)) out.get(e.footingId)?.push(e);
    }
  }
  return out;
}

/** Hrany zkosených základů projektu. */
export const hullEdges = modelMemo(
  (net: boolean) => String(net),
  (m: Model, net: boolean) => hullEdgesOf(foundation(m), net),
  2,
);
