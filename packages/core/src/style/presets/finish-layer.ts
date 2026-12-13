// Kořen stromu Úpravy povrchů (H1c, připomínka uživatele 13. 12.; Revit V/G › Paint, Archicad Cover fills):
// kategorie covering = malby, barvy, obklady a dlažby místností jako plocha s barvou. Skrytá = kreslí se jen
// holá konstrukce (bez barvy, zón a spárořezu) ve všech pohledech; Šedá = barvy a spáry zešednou. Spárořez
// sám řídí Šrafy › Spárořez. Dřív spadaly úpravy pod Desky › Podlahy a podhledy – uzel se zruší, jeho stav
// v kombinacích přejde na nový kořen (cesta Desky › Podlahy a podhledy: vidět jen s Deskami, šedá z kterékoli).
import type { Id } from '../../ids/index.ts';
import type { DisplaySettings, Layer, LayerCombination, LayerState } from '../types.ts';
import { HATCH_ROOT, treeLayerId } from './layer-tree.ts';

/** Klíč a stálé id kořene Úpravy povrchů. */
export const FINISH_LAYER_KEY = 'finishes';
export const FINISH_LAYER_ID = treeLayerId(FINISH_LAYER_KEY);
const OLD_ID = treeLayerId('slabs.coverings');

/** Stav nového kořene z cesty Desky › Podlahy a podhledy v kombinaci. */
function movedState(c: LayerCombination, path: readonly Id[]): LayerState | null {
  const states = path.map((id) => c.states[id]).filter((s): s is LayerState => !!s);
  if (!states.length) return null;
  const visible = states.every((s) => s.visible);
  const locked = states.some((s) => s.locked);
  const halftone = states.some((s) => s.halftone);
  const out = halftone ? { visible, locked, halftone } : { visible, locked };
  return out.visible && !out.locked && !halftone ? null : out;
}

/** Vrstvy bez covering a bez starého uzlu; nový kořen před Šrafami (pořadí v panelu). */
function finishLayers(d: DisplaySettings): Record<Id, Layer> {
  const node: Layer = {
    id: FINISH_LAYER_ID,
    name: 'Úpravy povrchů',
    kind: 'category',
    categories: ['covering'],
    key: FINISH_LAYER_KEY,
  };
  const out: Record<Id, Layer> = {};
  for (const l of Object.values(d.layers)) {
    if (l.id === OLD_ID) continue;
    if (l.key === HATCH_ROOT) out[node.id] = node;
    out[l.id] = l.categories.includes('covering')
      ? { ...l, categories: l.categories.filter((c) => c !== 'covering') }
      : l;
  }
  out[node.id] ??= node;
  return out;
}

/** Doplní kořen Úpravy povrchů (nový projekt i krok 103 → 104); projekt, který ho má, nechá být. */
export function withFinishLayer(d: DisplaySettings): DisplaySettings {
  if (d.layers[FINISH_LAYER_ID]) return d;
  const old = d.layers[OLD_ID];
  const desky = Object.values(d.layers).find((l) => !l.parentId && l.categories.includes('covering'));
  const path = [old?.parentId ?? desky?.id, old?.id].filter((id): id is Id => !!id);
  const combos = Object.fromEntries(
    Object.values(d.layerCombinations).map((c) => {
      const { [OLD_ID]: _drop, ...states } = c.states;
      const moved = movedState(c, path);
      return [c.id, { ...c, states: moved ? { ...states, [FINISH_LAYER_ID]: moved } : states }];
    }),
  );
  return { ...d, layers: finishLayers(d), layerCombinations: combos };
}
