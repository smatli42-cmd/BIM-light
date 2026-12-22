// Dotaz pro AI: strom vrstev (navrh-hladiny-kategorie 4.8) – klíč, název, rodič, druh, stav v pohledu a jeho
// zdroj (pohled / styl / výchozí), účinná viditelnost po cestě stromu a počet prvků. Skupiny anotací jsou
// kořeny druhu „annotation“ (druhá osa: anotace je vidět, když je vidět kategorie i skupina).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { modeOf } from '../style/layer-mode.ts';
import { layerDepth } from '../style/layer-tree.ts';
import { layerCounts } from '../view/layer-counts.ts';
import { layerCombinationOf, layerState, treeLayerState } from '../view/effective.ts';
import type { GraphicView } from '../view/types.ts';
import { defineQuery } from './types.ts';

function viewOf(m: Model, id: Id): { view: GraphicView; storeyId: Id | null } {
  const plan = m.views[id];
  if (plan) return { view: plan, storeyId: plan.storeyId };
  const other = m.sections[id] ?? m.views3d[id] ?? m.roomElevations[id];
  if (other) return { view: other, storeyId: null };
  return fail('not-found', `Pohled ${id} neexistuje`);
}

function sourceOf(m: Model, v: GraphicView, layerId: Id): 'view' | 'style' | 'default' {
  if (v.local.layerStates?.[layerId]) return 'view';
  return layerCombinationOf(m.display, v)?.states[layerId] ? 'style' : 'default';
}

export const layersTree = defineQuery<{ viewId?: Id }, unknown>({
  name: 'layers.tree',
  label: 'Strom vrstev',
  description:
    'Vrátí strom vrstev: kategorie a podkategorie modelu, kořen Anotace (Značky řezů › Stavební řezy / Řezy ' +
    'nábytku / Řezy zařizovacích předmětů, Kóty, Výškové kóty, Popisky, Texty, Čáry a šrafy) a skupiny ' +
    'anotací (kind annotation). U každé: id, key, name, parentId, depth. S viewId navíc vlastní stav ' +
    '(visible, locked, halftone; mode = normal / halftone = šedá / hidden) a jeho zdroj (source: view = místní úprava pohledu, style = kombinace stylu, ' +
    'default = vidět; style = kombinace vrstev pohledu, viz layerCombination.list), účinnou viditelnost a stav po cestě stromu (effectiveVisible, effectiveMode – šedý rodič zešedne děti) a počet prvků (count). Skrýt ' +
    'uzel v pohledu: view.setLayerStates (mode: hidden / halftone / normal; null = vrstva zpět podle stylu); skrytý rodič skryje i děti. Úpravy povrchů počítají úpravy přiřazené místnostem. Proč je ' +
    'prvek šedý: element.graphics › why (zdroj „vrstva … – šedá“). Kořen Šrafy (key hatches) › Šrafy řezu ' +
    '(hatches.cut) a Povrchové šrafy (hatches.surface) nemá prvky: jeho stav platí pro šrafy všech viditelných ' +
    'prvků (skrytá šrafa řezu nechá výplň řezu). Vypnout šrafy ve stylu nebo pohledu: display.setItems ' +
    '{ hatch.cut / hatch.surface: { visible: false } }.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id }, []),
  run(m, p) {
    const d = m.display;
    const target = p.viewId ? viewOf(m, p.viewId) : null;
    const counts = target ? layerCounts(m, target.storeyId) : null;
    return Object.values(d.layers).map((l) => ({
      id: l.id,
      key: l.key ?? null,
      name: l.name,
      kind: l.kind,
      parentId: l.parentId ?? null,
      depth: layerDepth(d, l.id),
      ...(target && {
        ...layerState(d, target.view, l.id),
        mode: modeOf(layerState(d, target.view, l.id)),
        source: sourceOf(m, target.view, l.id),
        effectiveVisible: treeLayerState(d, target.view, l.id).visible,
        effectiveMode: modeOf(treeLayerState(d, target.view, l.id)),
        count: l.kind === 'category' ? (counts?.get(l.id) ?? 0) : null,
      }),
    }));
  },
});
