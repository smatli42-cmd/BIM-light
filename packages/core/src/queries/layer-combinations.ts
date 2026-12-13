// Dotaz pro AI (H1b, pokyn uživatele 2026-12-13): uložené kombinace vrstev nezávislé na stylech – název,
// ve kterých stylech je výchozí, kolik pohledů ji vybralo a kterou používá zadaný pohled.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { layerCombinationOf } from '../view/effective.ts';
import type { GraphicView } from '../view/types.ts';
import { defineQuery } from './types.ts';

const graphicViews = (m: Model): GraphicView[] =>
  [m.views, m.views3d, m.sections, m.roomElevations].flatMap((r) => Object.values(r));

export const layerCombinationList = defineQuery<{ viewId?: Id }, unknown>({
  name: 'layerCombination.list',
  label: 'Kombinace vrstev',
  description:
    'Seznam uložených kombinací vrstev (nezávislé na stylech, jako v Archicadu): id, name, defaultOf = ' +
    'styly, které ji mají jako výchozí (taková nejde smazat), views = kolik pohledů si ji vybralo. S viewId ' +
    'navíc active = kombinace, kterou pohled používá, a modified = má pohled místní úpravy vrstev nad ní. ' +
    'Vybrat: view.setLayerCombination; uložit: layerCombination.create / save; rename, delete.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id }, []),
  run(m, p) {
    const d = m.display;
    const view = p.viewId
      ? (m.views[p.viewId] ??
        m.sections[p.viewId] ??
        m.views3d[p.viewId] ??
        m.roomElevations[p.viewId] ??
        fail('not-found', 'Pohled neexistuje'))
      : null;
    const active = view ? layerCombinationOf(d, view)?.id : undefined;
    const all = graphicViews(m);
    const combos = Object.values(d.layerCombinations).map((c) => ({
      id: c.id,
      name: c.name,
      defaultOf: Object.values(d.styles)
        .filter((s) => s.layerCombinationId === c.id)
        .map((s) => s.name),
      views: all.filter((v) => v.layerCombinationId === c.id).length,
      ...(view ? { active: c.id === active } : {}),
    }));
    return view
      ? { combinations: combos, modified: Object.keys(view.local.layerStates ?? {}).length > 0 }
      : { combinations: combos };
  },
});
