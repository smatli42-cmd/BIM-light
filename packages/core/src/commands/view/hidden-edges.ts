// Volba „Skryté hrany: kreslit čárkovaně / nekreslit“ (style/items/hidden-edges.ts): jeden příkaz pro okno
// Nastavení zobrazení i AI. Zapíše viditelnost položek zakrytých hran do stylu, do místní úpravy pohledu,
// nebo do všech stylů najednou (jeden krok Zpět). Prvky modelu se nemění (základ 31).
import { HIDDEN_EDGE_KEYS, hiddenEdgePatches, type HiddenEdgeMode } from '../../style/items/hidden-edges.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { applyItems, TARGET, type Target } from './items.ts';

type Params = Target & { allStyles?: boolean; mode: HiddenEdgeMode | null };

export const displaySetHiddenEdges = defineCommand<Params>({
  name: 'display.setHiddenEdges',
  label: 'Skryté hrany v pohledech a řezech',
  description:
    'Skryté hrany v pohledech, řezech a pohledech editoru skříně (dílce nábytku za dvířky nebo za lamelami, ' +
    'hrany schodiště za rovinou řezu): mode dashed = kreslit čárkovaně (čára „zakrytá hrana“), off = ' +
    'nekreslit (jen viditelné hrany, jako Revit Show Hidden Lines: None), null = výchozí podle podrobnosti. ' +
    'Cíl: styleId (všechny pohledy se stylem), viewId (místně jen pohled / řez), nebo allStyles: true (všechny ' +
    'styly – editor skříně kreslí podle stylu prvního půdorysu). Mění položky ' +
    `${HIDDEN_EDGE_KEYS.join(', ')}; stav ukáže dotaz display.hiddenEdges.`,
  group: 'Zobrazení',
  params: S.object(
    {
      ...TARGET,
      allStyles: { type: 'boolean', description: 've všech stylech (bez styleId a viewId)' },
      mode: {
        oneOf: [{ type: 'string', enum: ['dashed', 'off'] }, { type: 'null' }],
        description: 'dashed = čárkovaně, off = nekreslit, null = výchozí',
      },
    },
    ['mode'],
  ),
  examples: [
    { allStyles: true, mode: 'off' },
    { styleId: 'STYLE_ID', mode: 'dashed' },
    { viewId: 'VIEW_ID', mode: null },
  ],
  run(model, p) {
    const patches = hiddenEdgePatches(p.mode);
    if (!p.allStyles) return { model: applyItems(model, p, patches) };
    if (p.styleId || p.viewId) fail('invalid', 'allStyles se nekombinuje se styleId / viewId');
    const ids = Object.keys(model.display.styles);
    return { model: ids.reduce((m, styleId) => applyItems(m, { styleId }, patches), model) };
  },
});
