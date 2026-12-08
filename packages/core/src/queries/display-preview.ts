// Dotaz pro AI (NZ2, návrh nastavení zobrazení 4 a 6): náhled skupiny položek kresby jako SVG – tentýž
// vzorek, který ukazuje okno Nastavení zobrazení vedle tabulky. AI si po změně položky ověří, jak vypadá
// kresba ve stylu, v pohledu (styl + místní úprava) nebo v tovární podrobnosti.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { displayPreview, previewKinds, previewSvg, type PreviewKind } from '../display-preview/preview.ts';
import { DRAW_ITEM_GROUPS } from '../style/items/catalog.ts';
import type { ItemDetail } from '../style/items/types.ts';
import { defineQuery } from './types.ts';

interface Params {
  group: string;
  kind?: PreviewKind;
  styleId?: string;
  viewId?: string;
  detail?: ItemDetail;
  width?: number;
}

const GROUPS = ['Významy čar', ...DRAW_ITEM_GROUPS];

export const displayPreviewQuery = defineQuery<Params, unknown>({
  name: 'display.preview',
  label: 'Náhled nastavení zobrazení',
  description:
    'Náhled skupiny položek kresby (group – skupina z display.items, nebo „Významy čar“) jako SVG: malý ' +
    'vzorek (ukázka sample) nakreslený stejným jádrem jako výkres, ve stylu styleId, v pohledu viewId (styl ' +
    '+ místní úprava) nebo s továrními hodnotami podrobnosti detail. kind plan = půdorys (výchozí), section ' +
    '= řez; kinds = zobrazení, která skupina má. width = šířka v px (výchozí 600). Stejný obrázek ukazuje ' +
    'okno Nastavení zobrazení.',
  group: 'Zobrazení',
  params: S.object(
    {
      group: S.enumOf(GROUPS, 'skupina položek'),
      kind: S.enumOf(['plan', 'section'], 'půdorys (výchozí) nebo řez'),
      styleId: S.id,
      viewId: S.id,
      detail: S.enumOf(['coarse', 'medium', 'fine'], 'tovární hodnoty podrobnosti'),
      width: S.number('šířka obrázku v px, výchozí 600', { minimum: 100, maximum: 2000 }),
    },
    ['group'],
  ),
  examples: [
    { group: 'Stěny', styleId: 'STYLE_ID' },
    { group: 'Okna a dveře', viewId: 'VIEW_ID' },
  ],
  run(m, p) {
    const kind = p.kind ?? previewKinds(p.group)[0] ?? 'plan';
    let target;
    if (p.detail) target = { detail: p.detail };
    else if (p.viewId) {
      const v =
        m.views[p.viewId] ?? m.sections[p.viewId] ?? fail('not-found', `Pohled ${p.viewId} neexistuje`);
      target = { styleId: v.styleId, local: v.local };
    } else if (p.styleId) {
      if (!m.display.styles[p.styleId]) fail('not-found', `Styl ${p.styleId} neexistuje`);
      target = { styleId: p.styleId };
    } else return fail('invalid', 'Zadej styleId, viewId nebo detail');
    const preview = displayPreview(m.display, p.group, kind, target);
    if (!preview) return fail('invalid', `Skupina ${p.group} nemá náhled v zobrazení ${kind}`);
    const svg = previewSvg(m.display, preview, p.width ?? 600);
    return { sample: preview.sample, kind, kinds: previewKinds(p.group), ...svg };
  },
});
