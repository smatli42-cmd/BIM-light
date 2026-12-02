// Volná hloubka a výška zábradlí podle ČSN 74 3305 (katalog-schodiste 31): volná hloubka = výška spodku
// zábradlí nad nejvyšší deskou pod volnou stranou trasy (300 mm za osou; otvor v desce desku přeruší).
// Bez desky pod volnou stranou se bere terén ±0,000 (terén v modelu zatím není – Rozhodl Code); pod ±0 nejnižší
// podlaží. Výška: do depthLow snížená, do depthHigh základní, nad ní zvýšená (data sady pravidel).
import type { Vec3 } from '../covering/frame.ts';
import { leftNormal, mul, norm, add, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import type { RailPiece } from './path.ts';
import type { RailingRules } from './types.ts';

const AWAY = 300;

function inside(p: Vec2, poly: readonly Vec2[]): boolean {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i] as Vec2;
    const b = poly[j] as Vec2;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
}

/** Nejvyšší horní líc desky pod bodem p níž než z (bez otvorů v desce); null = žádná. */
function floorBelow(m: Model, p: Vec2, z: number): number | null {
  let best: number | null = null;
  const holes = Object.values(m.slabOpenings ?? {});
  for (const e of Object.values(m.elements)) {
    if (e.category !== 'slab' || e.variant.kind !== 'main') continue;
    const s = e as Slab;
    if (!inside(p, s.outline) || (s.holes ?? []).some((h) => inside(p, h))) continue;
    if (holes.some((o) => o.hostIds.includes(s.id) && inside(p, o.outline))) continue;
    const top = slabLevels(m, s).top;
    if (top < z - 1 && (best === null || top > best)) best = top;
  }
  return best;
}

const ground = (m: Model, z: number): number =>
  z > 0 ? 0 : Math.min(0, ...Object.values(m.storeys).map((s) => s.elevation));

/** Největší volná hloubka pod trasou (mm). */
export function freeDepth(m: Model, pieces: readonly RailPiece[]): number {
  let depth = 0;
  for (const pc of pieces) {
    const sides = pc.freeSide === 'both' ? [1, -1] : pc.freeSide === 'left' ? [1] : [-1];
    const pts = pc.points;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)] as Vec3;
      const b = pts[Math.min(pts.length - 1, i + 1)] as Vec3;
      const d = norm(sub(b, a));
      if (!Number.isFinite(d.x)) continue;
      const q = pts[i] as Vec3;
      for (const k of sides) {
        const p = add(q, mul(leftNormal(d), k * AWAY));
        const below = floorBelow(m, p, q.z) ?? ground(m, q.z);
        depth = Math.max(depth, q.z - below);
      }
    }
  }
  return depth;
}

/** Výška zábradlí podle volné hloubky (ČSN 74 3305). */
export function requiredHeight(rules: RailingRules, depth: number): number {
  if (depth <= rules.depthLow) return rules.heightLow;
  return depth <= rules.depthHigh ? rules.height : rules.heightHigh;
}
