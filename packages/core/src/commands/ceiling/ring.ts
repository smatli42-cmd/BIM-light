// Obrys podhledu a úrovně v příkazech (P4): body, oblouky jako vyboulení úseků a poloměr rohů.
import { counterClockwise, hasArcs, maxRadius, ringOf, ringPoints } from '../../ceiling/ring.ts';
import type { CeilingRing } from '../../ceiling/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { S } from '../schema.ts';
import { validOutline } from '../slab/shared.ts';
import { fail } from '../types.ts';

export interface RingInput {
  points?: Vec2[];
  bulges?: number[];
  radius?: number;
}

export const RING_SCHEMA = {
  bulges: {
    type: 'array' as const,
    items: { type: 'number' as const },
    description:
      'oblouky obrysu points: vyboulení úseku z bodu i do dalšího = tan(středový úhel / 4), kladné ven u obrysu ' +
      'proti směru hodin, 0 = úsečka; kruh = 4 body a samé 0.41421',
  },
  radius: S.number('poloměr rohů (mm), 0 = ostré; roh na stěně zůstane ostrý', { minimum: 0 }),
};

const span = (v: number) => String(Math.floor(v)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

/** Poloměr, který se na rohy vejde. */
export function withRadius(r: CeilingRing, radius: number | undefined): CeilingRing {
  if (radius === undefined) return r;
  const max = maxRadius(r);
  if (radius > max + 0.5) fail('invalid', `Poloměr jde od 0 do ${span(max)} mm`);
  return ringOf(r.points, r.bulges, radius);
}

/** Platný obrys proti směru hodin; oblouky zůstanou oblouky. */
export function validRing(points: readonly Vec2[], bulges?: readonly number[], radius?: number): CeilingRing {
  if (bulges && bulges.length !== points.length)
    fail('invalid-params', `bulges má mít ${points.length} čísel, jedno pro každý úsek obrysu`);
  if (bulges?.some((b) => !Number.isFinite(b) || Math.abs(b) > 50))
    fail('invalid-params', 'Vyboulení oblouku je mimo rozsah');
  const raw = ringOf(points, bulges);
  if (!hasArcs(raw)) return withRadius(ringOf(validOutline(points)), radius);
  const ring = counterClockwise(raw);
  validOutline(ringPoints(ring));
  return withRadius(ring, radius);
}

/** Nový obrys; dosavadní poloměr rohů zůstane, když se nezadá jiný, nejvýš tak velký, jak se vejde. */
export function reshapedRing(points: readonly Vec2[], p: RingInput, old: number | undefined): CeilingRing {
  const ring = validRing(points, p.bulges, p.radius);
  return p.radius === undefined && old ? withRadius(ring, Math.min(old, Math.floor(maxRadius(ring)))) : ring;
}
