// Náhled rozdělané kóty v řezu a pohledu (pokyn uživatele 2026-12-31): od prvního cíle ke kurzoru, u řetězu všechny
// úseky. Kreslí se stejnou funkcí jako hotová kóta; v modelu nic nevznikne.
import { dimensionLookIn } from '../dimension/look.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { annotationFacts } from '../section/facts.ts';
import type { Section } from '../section/types.ts';
import { drawSectionDim } from './draw.ts';
import type { SectionDimOrientation } from './types.ts';

/** Náhled úseků daných body kótovací čáry (směr `orientation`), číslo jako u hotové kóty. */
export function drawSectionDimParts(
  model: Model,
  s: Section,
  orientation: SectionDimOrientation,
  parts: readonly (readonly [Vec2, Vec2])[],
): Primitive[] {
  const look = dimensionLookIn(
    model.display,
    s,
    annotationFacts('náhled', 'dimension', { kind: 'sectionDim' }, ''),
  );
  if (!look.visible) return [];
  return parts.flatMap(([a, b]) =>
    Math.hypot(b.x - a.x, b.y - a.y) < 0.5
      ? []
      : drawSectionDim({ id: 'náhled', orientation }, [a, b], look, s.scale),
  );
}

/** Úseky mezi souřadnicemi `ats` (u svislé výšky, u vodorovné u) s kótovací čárou v `offset`. */
export function drawSectionDimRow(
  model: Model,
  s: Section,
  vertical: boolean,
  ats: readonly number[],
  offset: number,
): Primitive[] {
  const at = (v: number): Vec2 => (vertical ? { x: offset, y: v } : { x: v, y: offset });
  const order = [...ats].sort((a, b) => a - b);
  const parts = order.slice(1).map((b, i) => [at(order[i] as number), at(b)] as const);
  return drawSectionDimParts(model, s, vertical ? 'vertical' : 'horizontal', parts);
}
