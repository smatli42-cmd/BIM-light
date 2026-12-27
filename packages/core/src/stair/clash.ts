// Kolize schodiště se stěnami a dveřmi (etapa K3, rozhodl Code 108–110): tělesa schodiště (stupně, desky,
// schodnice, sloupky) proti tělesům stěn a proti prostoru před dveřmi. Stěna = obrys × výška; průchozí otvor
// ve stěně kolizi ruší, když těleso projde celé pod nadpražím. Prostor dveří = šířka dveří × (tloušťka stěny +
// `reach` na obě strany) od podlahy k nadpraží: stupně v něm, schodiště nad ním níž než nadpraží a rameno
// hned za prahem (chybí podesta) jsou nálezy. Jen čte model; kontrola nikdy nebrání (C2).
import { usableModel } from '../draw-guard/drawable.ts';
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { allWalls, findWall } from '../wall/queries.ts';
import {
  area,
  boxesMeet,
  boxOfPts,
  clipConvex,
  openingZone,
  solidPlan,
  wallPlan,
  zRangeOver,
  type OpeningZone,
  type SolidPlan,
  type WallPlan,
} from './clash-geom.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairSolid } from './solids.ts';
import type { Stair } from './types.ts';

export interface WallClash {
  readonly wallId: string;
  /** Nejhlubší průnik kolmo ke stěně (mm). */
  readonly depth: number;
  /** Jednotkový směr od stěny ke schodišti (posun ven ze stěny). */
  readonly away: Vec2;
  readonly keys: readonly string[];
}

export type DoorClashKind = 'inside' | 'overhead' | 'below';

export interface DoorClash {
  readonly openingId: string;
  readonly kind: DoorClashKind;
  /** Volná výška nad prahem (overhead) nebo o kolik je rameno pod prahem (below), mm. */
  readonly height: number;
  readonly keys: readonly string[];
  readonly zone: OpeningZone;
  /** Body obálek kolidujících těles (pro návrh posunu). */
  readonly points: readonly Vec2[];
}

export interface StairClashes {
  readonly walls: readonly WallClash[];
  readonly doors: readonly DoorClash[];
}

/** Výchozí hloubka prostoru před dveřmi na každou stranu (mm; sada pravidel `doorClearance`). */
export const DOOR_REACH = 1000;
const TOL = 2;

const centroid = (p: readonly Vec2[]): Vec2 => ({
  x: p.reduce((s, q) => s + q.x, 0) / p.length,
  y: p.reduce((s, q) => s + q.y, 0) / p.length,
});

/** Průnik tělesa se stěnou mimo průchozí otvory (hloubka kolmo ke stěně), nebo null. */
function wallHit(m: Model, w: WallPlan, sp: SolidPlan): { depth: number; at: Vec2 } | null {
  if (Math.min(sp.z1, w.top) - Math.max(sp.z0, w.bottom) <= 1) return null;
  const inter = clipConvex(w.outline, sp.hull);
  if (inter.length < 3 || area(inter) < 100) return null;
  const at = centroid(inter);
  const n = w.normalAt(at);
  const ds = inter.map((p) => dot(p, n));
  const depth = Math.max(...ds) - Math.min(...ds);
  if (depth <= TOL) return null;
  // Průchozí otvor: těleso, které leží celé v otvoru pod nadpražím, do stěny nezasahuje.
  for (const o of Object.values(m.openings).filter((x) => x.hostId === w.wall.id && x.kind === 'through')) {
    const z = openingZone(m, o, w.wall, 0);
    if (!z || area(clipConvex(inter, z.rect)) < area(inter) - 1) continue;
    const r = zRangeOver(sp.solid, z.rect);
    if (!r || (r[0] >= z.bottom - 1 && r[1] <= z.top + 1)) return null;
  }
  return { depth, at };
}

function wallClashes(m: Model, s: Stair, plans: readonly SolidPlan[]): WallClash[] {
  if (!plans.length) return [];
  const box = boxOfPts(plans.flatMap((p) => p.hull));
  const center = { x: (box.min.x + box.max.x) / 2, y: (box.min.y + box.max.y) / 2 };
  const out: WallClash[] = [];
  for (const wall of allWalls(m)) {
    // Konzolové schodiště je do své stěny vetknuté záměrně; bourané stěny nepřekáží.
    if (wall.id === s.wallId || wall.status === 'demolished' || wall.variant.kind !== 'main') continue;
    const w = wallPlan(m, wall);
    if (!boxesMeet(w.box, box)) continue;
    let best: { depth: number; at: Vec2 } | null = null;
    const keys: string[] = [];
    for (const sp of plans) {
      if (!boxesMeet(sp.box, w.box)) continue;
      const hit = wallHit(m, w, sp);
      if (!hit) continue;
      keys.push(sp.solid.key);
      if (!best || hit.depth > best.depth) best = hit;
    }
    if (!best) continue;
    const n = w.normalAt(best.at);
    const sign = dot(sub(center, best.at), n) >= 0 ? 1 : -1;
    out.push({ wallId: wall.id, depth: best.depth, away: { x: n.x * sign, y: n.y * sign }, keys });
  }
  return out;
}

/** Jak těleso nad prostorem dveří koliduje (nebo null). */
function doorKind(r: [number, number], z: OpeningZone): { kind: DoorClashKind; height: number } | null {
  const [lo, hi] = r;
  if (lo >= z.top - 1) return null;
  if (Math.abs(hi - z.bottom) <= 20) return null;
  if (hi < z.bottom - 20) return hi > z.bottom - 600 ? { kind: 'below', height: z.bottom - hi } : null;
  return lo > z.bottom + 1000 ? { kind: 'overhead', height: lo - z.bottom } : { kind: 'inside', height: 0 };
}

const RANK: Record<DoorClashKind, number> = { inside: 3, below: 2, overhead: 1 };

function doorClashes(m: Model, g: StairGeometry, plans: readonly SolidPlan[], reach: number): DoorClash[] {
  if (!plans.length) return [];
  const box = boxOfPts(plans.flatMap((p) => p.hull));
  const out: DoorClash[] = [];
  for (const o of Object.values(m.openings)) {
    if (o.kind !== 'through' || o.sill > 50 || o.variant.kind !== 'main') continue;
    const w = findWall(m, o.hostId);
    const z = w && openingZone(m, o, w, reach);
    if (!z || z.top < g.bottom || z.bottom > g.top + 100 || !boxesMeet(boxOfPts(z.rect), box)) continue;
    let worst: { kind: DoorClashKind; height: number } | null = null;
    const keys: string[] = [];
    const points: Vec2[] = [];
    for (const sp of plans) {
      const r = boxesMeet(sp.box, boxOfPts(z.rect)) ? zRangeOver(sp.solid, z.rect) : null;
      const k = r && doorKind(r, z);
      if (!k) continue;
      keys.push(sp.solid.key);
      points.push(...sp.hull);
      if (!worst || RANK[k.kind] > RANK[worst.kind] || (k.kind === worst.kind && k.height < worst.height))
        worst = k;
    }
    if (worst) out.push({ openingId: o.id, ...worst, keys, zone: z, points });
  }
  return out;
}

/** Kolize schodiště se stěnami a s prostorem před dveřmi (tělesa schodiště i se sloupky). */
export function stairClashes(
  model: Model,
  s: Stair,
  g: StairGeometry,
  solids: readonly StairSolid[],
  reach = DOOR_REACH,
): StairClashes {
  // Stěna, kterou nejde spočítat (bez typu), a její dveře se nekontrolují – jinak by shodily kontrolu celou.
  const m = usableModel(model);
  const plans = solids.filter((x) => x.faces.length).map(solidPlan);
  return { walls: wallClashes(m, s, plans), doors: doorClashes(m, g, plans, reach) };
}
