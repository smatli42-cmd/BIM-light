// Grafika na desce obložené lamelami (průchod nábytkem 3): leží na lamelách, ne schovaná pod nimi. Zvednutí se počítá
// z obkladu na téže ploše, neukládá se.
import { dot, sub } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import { slatLayoutOf } from './slat-clad.ts';
import type { Board, Cabinet } from './types.ts';
import type { UpholsterySide } from './upholstery-types.ts';

/** O kolik mm před desku grafika vystoupí; `corners` = rohy kresby v soustavě skříně. */
export function graphicLift(
  m: Model,
  c: Cabinet,
  b: Board,
  side: UpholsterySide,
  corners: readonly Vec3[],
): number {
  const face =
    side === 'front' || side === 'left' ? 'front' : side === 'back' || side === 'right' ? 'back' : null;
  const across = (side === 'left' || side === 'right') === (b.orientation === 'side');
  if (!face || !across || b.orientation === 'flat') return 0;
  const zs = corners.map((p) => p.z);
  const lifts = (c.slatClads ?? []).map((l) => {
    if (l.host.kind !== 'board' || l.host.id !== b.id || l.host.face !== face) return 0;
    if (Math.max(...zs) <= l.z || Math.min(...zs) >= l.z + l.height) return 0;
    const r = slatLayoutOf(m, c, l);
    const [p, q] = r?.host.points ?? [];
    if (!r || !p || !q || !r.positions.length) return 0;
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const along = corners.map((k) => dot(sub(k, p), sub(q, p)) / len);
    const [lo, hi] = [Math.min(...r.positions) - r.width / 2, Math.max(...r.positions) + r.width / 2];
    if (Math.max(...along) <= lo || Math.min(...along) >= hi) return 0;
    return (l.backing?.thickness ?? 0) + r.depth;
  });
  return Math.max(0, ...lifts);
}
