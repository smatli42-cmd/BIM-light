// Skutečné výšky čar ve výkresu (navrh-teren T2 5): konce LINE, vrcholy 3D křivky a výška celé ploché křivky. Kresba
// sama je rovinná, proto se výška k vrcholu dohledá podle místa.
import type { Vec2 } from '../../geometry/index.ts';
import { applyTo, type Affine } from '../../dxf/affine.ts';
import type { Rec } from '../../dxf/types.ts';
import { numOf, pointOf } from '../../dxf/values.ts';

/** Výška (m) v bodě čáry v jednotkách výkresu; null = výkres ji tu nemá. */
export type HeightLookup = (p: Vec2, unit: number) => number | null;

/** Menší číslo je plochý výkres. */
const LEAST = 0.5;

function ends(r: Rec): readonly (readonly [Vec2, number])[] {
  if (r.type === 'LINE')
    return [
      [pointOf(r, 10), numOf(r, 30, 0)],
      [pointOf(r, 11), numOf(r, 31, 0)],
    ];
  if (r.type !== 'POLYLINE') return [];
  const all = numOf(r, 30, 0);
  return r.children
    .filter((v) => v.type === 'VERTEX')
    .map((v) => [pointOf(v, 10), numOf(v, 30, 0) || all] as const);
}

export function heightLookup(r: Rec, m: Affine): HeightLookup | null {
  const flat = r.type === 'LWPOLYLINE' ? numOf(r, 38, 0) : 0;
  if (flat) return (_, unit) => (Math.abs(flat * unit) > LEAST ? flat * unit : null);
  const list = ends(r).filter(([, z]) => z !== 0);
  if (!list.length) return null;
  const at = list.map(([p, z]) => ({ p: applyTo(m, p), z }));
  return (q, unit) => {
    const hit = at.find(({ p }) => Math.hypot(p.x - q.x, p.y - q.y) * unit < 1e-3);
    return hit && Math.abs(hit.z * unit) > LEAST ? hit.z * unit : null;
  };
}
