// Dotaz pro AI: volba „Skryté hrany“ (style/items/hidden-edges.ts) – stav ve všech stylech, nebo v jednom
// pohledu / řezu. Zápis: display.setHiddenEdges.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import {
  HIDDEN_EDGE_KEYS,
  allStylesHiddenEdges,
  styleHiddenEdges,
  viewHiddenEdges,
} from '../style/items/hidden-edges.ts';
import { orderedStyles } from '../style/sets.ts';
import { defineQuery } from './types.ts';

export const displayHiddenEdges = defineQuery<{ viewId?: string }, unknown>({
  name: 'display.hiddenEdges',
  label: 'Skryté hrany v pohledech a řezech',
  description:
    'Stav volby Skryté hrany: dashed = kreslí se čárkovaně, off = nekreslí se, mixed = položky upravené ' +
    'jednotlivě. Bez parametrů souhrn (all) a stav v každém stylu (styles); viewId = stav v pohledu či řezu ' +
    '(styl + místní úprava). keys = položky kresby, které volba ovládá. Zápis: display.setHiddenEdges.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id }, []),
  examples: [{}, { viewId: 'VIEW_ID' }],
  run(m, p) {
    const d = m.display;
    if (p.viewId) {
      const v =
        m.views[p.viewId] ?? m.sections[p.viewId] ?? fail('not-found', `Pohled ${p.viewId} neexistuje`);
      return { viewId: v.id, name: v.name, state: viewHiddenEdges(d, v), keys: HIDDEN_EDGE_KEYS };
    }
    const styles = orderedStyles(d).map((s) => ({ id: s.id, name: s.name, state: styleHiddenEdges(d, s) }));
    return { all: allStylesHiddenEdges(d), styles, keys: HIDDEN_EDGE_KEYS };
  },
});
