// Podhled v půdorysu (návrh podhledů, kap. 5): jen volné okraje nad rovinou řezu, čárkovaně. Plochy a výšky patří do
// výkresu podhledů (P6).
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import { ceilingEdges2d } from './pick.ts';
import { shownCeilings } from './shown.ts';

export const drawCeilings = (m: Model, view: View, log?: SkipLog): Primitive[] =>
  shownCeilings(m, view)
    .filter((x) => x.s.ceiling.storeyId === view.storeyId)
    .flatMap(
      each(
        log,
        'ceiling',
        ({ s, g }): Primitive[] => {
          const stroke = g.item('ceiling.edge')?.stroke;
          if (!stroke) return [];
          const source = { elementId: s.ceiling.id, role: 'okraj podhledu' };
          return ceilingEdges2d(m, s).map((points) => ({
            kind: 'line',
            points,
            closed: false,
            stroke,
            source,
          }));
        },
        (x) => x.s.ceiling.id,
      ),
    );
