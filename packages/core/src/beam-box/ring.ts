// Obrys proti směru hodin na mřížce, na které se plochy bezpečně odečítají.
import { snapRing } from '../footing/rings.ts';
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';

export const ccwRing = (r: readonly Vec2[]): Vec2[] =>
  snapRing(signedArea(r) < 0 ? [...r].reverse() : r).map((p) => ({ x: p.x, y: p.y }));
