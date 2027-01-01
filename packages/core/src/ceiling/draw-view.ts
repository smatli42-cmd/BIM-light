// Podhled v půdorysu (návrh podhledů, kap. 5): jen hrany nad rovinou řezu, čárkovaně, s krčkem a LED páskem. Plochy a výšky patří do
// výkresu podhledů (P6).
import { drawFixtures } from '../ceiling-fixture/draw-plan.ts';
import { each, group, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import { drawFolds } from './attic-plan.ts';
import { planLines, profiledRuns } from './edge-bodies.ts';
import { shownCeilings } from './shown.ts';

export const drawCeilings = (m: Model, view: View, log?: SkipLog): Primitive[] => [
  ...drawEdges(m, view, log),
  ...group(log, 'electro', () => drawFixtures(m, view)),
];

const drawEdges = (m: Model, view: View, log?: SkipLog): Primitive[] =>
  shownCeilings(m, view)
    .filter((x) => x.s.ceiling.storeyId === view.storeyId)
    .flatMap(
      each(
        log,
        'ceiling',
        ({ s, g }): Primitive[] => [
          ...drawFolds(m, s, g.item('ceiling.edge')?.stroke),
          // Trojúhelníkové čelo podhledu vikýře po stranách se v půdorysu nekreslí, jen zadní hrana.
          ...profiledRuns(m, s)
            .filter((p) => !p.run.slant)
            .flatMap(planLines)
            .flatMap(({ key, role, points, closed }): Primitive[] => {
              const stroke = g.item(key)?.stroke;
              return stroke
                ? [{ kind: 'line', points, closed, stroke, source: { elementId: s.ceiling.id, role } }]
                : [];
            }),
        ],
        (x) => x.s.ceiling.id,
      ),
    );
