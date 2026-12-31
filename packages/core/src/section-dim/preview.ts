// Náhled rozdělané kóty v řezu a pohledu (pokyn uživatele 2026-12-31): od prvního cíle ke kurzoru, u řetězu všechny
// úseky. Kreslí se stejnou funkcí jako hotová kóta; v modelu nic nevznikne.
import { dimensionLookIn } from '../dimension/look.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { annotationFacts } from '../section/facts.ts';
import type { Section } from '../section/types.ts';
import { drawSectionDim } from './draw.ts';

/** Úseky mezi souřadnicemi `ats` (u svislé výšky, u vodorovné u) s kótovací čárou v `offset`. */
export function drawSectionDimRow(
  model: Model,
  s: Section,
  vertical: boolean,
  ats: readonly number[],
  offset: number,
): Primitive[] {
  const look = dimensionLookIn(
    model.display,
    s,
    annotationFacts('náhled', 'dimension', { kind: 'sectionDim' }, ''),
  );
  if (!look.visible) return [];
  const at = (v: number): Vec2 => (vertical ? { x: offset, y: v } : { x: v, y: offset });
  const order = [...ats].sort((a, b) => a - b);
  return order.slice(1).flatMap((b, i) => {
    const a = order[i] as number;
    if (b - a < 0.5) return [];
    const orientation = vertical ? 'vertical' : 'horizontal';
    return drawSectionDim({ id: 'náhled', orientation }, [at(a), at(b)], look, s.scale);
  });
}
