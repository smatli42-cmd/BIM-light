// Podhled v půdorysu (návrh podhledů, kap. 5): jen hrany nad rovinou řezu, čárkovaně, s krčkem a LED páskem. Plochy a výšky patří do
// výkresu podhledů (P6).
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import { edgeLines, profiledRuns } from './edge-bodies.ts';
import { shownCeilings } from './shown.ts';

export const drawCeilings = (m: Model, view: View, log?: SkipLog): Primitive[] =>
  shownCeilings(m, view)
    .filter((x) => x.s.ceiling.storeyId === view.storeyId)
    .flatMap(
      each(
        log,
        'ceiling',
        ({ s, g }): Primitive[] => {
          const line = (
            key: 'ceiling.edge' | 'ceiling.neck' | 'ceiling.led',
            role: string,
            points: readonly Vec2[] | null,
            closed: boolean,
          ): Primitive[] => {
            const stroke = points && g.item(key)?.stroke;
            return points && stroke
              ? [{ kind: 'line', points, closed, stroke, source: { elementId: s.ceiling.id, role } }]
              : [];
          };
          return profiledRuns(m, s).flatMap((p) => {
            const l = edgeLines(p);
            const edge = p.run.place === 'edge' ? l.edge : null;
            return [
              ...line('ceiling.edge', 'okraj podhledu', edge, l.closed),
              ...line('ceiling.neck', 'rub kaslíku podhledu', l.neck, l.closed),
              ...line('ceiling.led', 'LED pásek podhledu', l.led, l.closed),
            ];
          });
        },
        (x) => x.s.ceiling.id,
      ),
    );
