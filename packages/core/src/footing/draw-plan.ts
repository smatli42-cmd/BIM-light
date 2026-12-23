// Kresba půdorysu základů: čáry spojených pasů a osy přes funkci grafiky; bez výplně a šraf (návrh 3.10).
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { tessellate } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { footingFacts } from './facts.ts';
import { foundation } from './foundation.ts';
import { footingLines, type FootingLineRole } from './plan-lines.ts';

const ITEM = { outline: 'footing.outline', top: 'footing.top', hidden: 'footing.hidden' } as const;
const ROLE: Record<FootingLineRole, string> = {
  outline: 'obrys základu',
  top: 'horní hrana základu',
  hidden: 'skrytá hrana základu',
};

export const FOOTING_SUBJECT = { kind: 'footing', category: 'footing' } as const;

export function drawFootings(m: Model, view: View, log?: SkipLog): Primitive[] {
  if (!subjectState(m.display, view, FOOTING_SUBJECT).visible) return [];
  const own = foundation(m)
    .filter((s) => s.footing.storeyId === view.storeyId && s.footing.variant.kind === 'main')
    .map((s) => ({ s, id: s.footing.id }));
  const lines = own.length ? footingLines(m) : [];
  return own.flatMap(
    each(log, 'footing', ({ s, id }): Primitive[] => {
      const gx = resolveGraphics(m.display, view, footingFacts(m, s.footing));
      if (!gx.effect.visible) return [];
      const axis = gx.item('footing.axis')?.stroke;
      return [
        ...lines
          .filter((l) => l.footingId === id)
          .flatMap((l): Primitive[] => {
            const stroke = gx.item(ITEM[l.role])?.stroke;
            const source = { elementId: id, role: ROLE[l.role] };
            return stroke ? [{ kind: 'line', points: l.points, closed: l.closed, stroke, source }] : [];
          }),
        ...(axis
          ? [
              {
                kind: 'line' as const,
                points: tessellate(s.axis),
                closed: false,
                stroke: axis,
                source: { elementId: id, role: 'osa základu' },
              },
            ]
          : []),
      ];
    }),
  );
}
