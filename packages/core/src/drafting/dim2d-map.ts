// Kóta 2D po otočení a zrcadlení (revize 30. 12. 2026). Lineární kóta měří vodorovně nebo svisle; kdyby zůstala
// lineární i po otočení o 30°, ukázala by u čáry 3 000 mm jen 2 598. AutoCAD otočí směr měření s kresbou – tady
// ji převezme zarovnaná kóta, která měří ve směru svých bodů. Ostatní druhy na natočení nezávisí.
import { add, cross, dot, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { linearDir } from './dim2d.ts';
import type { DraftShape } from './types.ts';

type DimShape = Extract<DraftShape, { kind: 'dim' }>;
const TOL = 1e-6;

export function mapDim(s: DimShape, f: (p: Vec2) => Vec2): DimShape {
  const [a, b, at] = s.points;
  const mapped: DimShape = { ...s, points: s.points.map(f) };
  if (s.dim !== 'linear' || !a || !b || !at) return mapped;
  const dir = linearDir(a, b, at);
  const turned = norm(sub(f(add(a, dir)), f(a)));
  const [a2, b2, at2] = mapped.points as [Vec2, Vec2, Vec2];
  if (Math.abs(cross(turned, linearDir(a2, b2, at2))) < TOL) return mapped;
  // Body neleží ve směru měření: druhý bod se promítne na rovnoběžku prvním, aby číslo zůstalo. Navázaná kóta by
  // dál měřila šikmou vzdálenost úchytů, proto se odpojí.
  if (Math.abs(cross(sub(b, a), dir)) < TOL) return { ...mapped, dim: 'aligned' };
  const { refs: _drop, ...free } = mapped;
  void _drop;
  return { ...free, dim: 'aligned', points: [f(a), f(add(a, mul(dir, dot(sub(b, a), dir)))), f(at)] };
}
