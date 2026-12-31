// Kaslík v půdorysu a v pohledu na strop: jen hrany dna. V půdorysu jsou nad rovinou řezu, kreslí se tence čárkovaně
// jako ostatní hrany podhledu; pohled na strop je vidí zdola plnou čarou.
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import { shownBoxes } from './facts.ts';
import { boxEdges } from './outline.ts';

export const drawBeamBoxes = (m: Model, view: View, log?: SkipLog): Primitive[] =>
  shownBoxes(m, view)
    .filter((x) => x.s.box.storeyId === view.storeyId)
    .flatMap(
      each(
        log,
        'ceiling',
        ({ s, g }): Primitive[] => {
          const stroke = g.item(view.kind === 'ceiling' ? 'ceiling.face' : 'ceiling.edge')?.stroke;
          if (!stroke) return [];
          return boxEdges(s).map((points) => ({
            ...{ kind: 'line', points, closed: false, stroke },
            source: { elementId: s.box.id, role: 'hrana kaslíku na trám' },
          }));
        },
        (x) => x.s.box.id,
      ),
    );
