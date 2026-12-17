// Volba „Skryté hrany: kreslit čárkovaně / nekreslit“ (style/items/hidden-edges.ts): jeden příkaz pro okno
// Nastavení zobrazení i AI. Zapíše viditelnost položek zakrytých hran do stylu, do místní úpravy pohledu,
// nebo do všech stylů najednou (jeden krok Zpět) – ty zároveň smažou místní úpravy těchto položek v pohledech,
// aby přepínač okna odpovídal kresbě (kontrola rozdílu). Prvky modelu se nemění (základ 31).
import type { Model } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import { withItems } from '../../style/items/store.ts';
import type { View } from '../../view/types.ts';
import { putSection } from '../section/section.ts';
import { HIDDEN_EDGE_KEYS, hiddenEdgePatches, type HiddenEdgeMode } from '../../style/items/hidden-edges.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { applyItems, TARGET, type Target } from './items.ts';

const NULLS = Object.fromEntries(HIDDEN_EDGE_KEYS.map((k) => [k, null]));
const hasLocal = (v: { local: { items?: Readonly<Record<string, unknown>> } }) =>
  HIDDEN_EDGE_KEYS.some((k) => v.local.items?.[k] !== undefined);

/** Smaže místní úpravy položek zakrytých hran ve všech pohledech a řezech (i v zamčených – jen vrací ke stylu). */
function clearLocal(model: Model): Model {
  const views = Object.values(model.views).filter(hasLocal);
  const sections = Object.values(model.sections).filter(hasLocal);
  const m = views.reduce((acc, v) => putView(acc, { ...v, local: withItems(v.local, NULLS) } as View), model);
  return sections.reduce((acc, s) => putSection(acc, { ...s, local: withItems(s.local, NULLS) }), m);
}

type Params = Target & { allStyles?: boolean; mode: HiddenEdgeMode | null };

export const displaySetHiddenEdges = defineCommand<Params>({
  name: 'display.setHiddenEdges',
  label: 'Skryté hrany v pohledech a řezech',
  description:
    'Skryté hrany v pohledech, řezech a pohledech editoru skříně (dílce nábytku za dvířky nebo za lamelami, ' +
    'hrany schodiště za rovinou řezu): mode dashed = kreslit čárkovaně (čára „zakrytá hrana“), off = ' +
    'nekreslit (jen viditelné hrany, jako Revit Show Hidden Lines: None), null = výchozí podle podrobnosti. ' +
    'Cíl: styleId (všechny pohledy se stylem), viewId (místně jen pohled / řez), nebo allStyles: true (všechny ' +
    'styly a zároveň smaže místní úpravy těchto položek v pohledech; editor skříně kreslí podle stylu prvního ' +
    'půdorysu). Mění položky ' +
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
    return { model: clearLocal(ids.reduce((m, styleId) => applyItems(m, { styleId }, patches), model)) };
  },
});
