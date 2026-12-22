// Hromadný zápis stavů vrstev do pohledu – společný příkazům view / view3d / section / roomElevation
// .setLayerStates (panel Vrstvy: klik, tažení přes sloupec, zámek, modrá tečka). null u vrstvy zruší její
// místní úpravu, stav je pak zase podle stylu nebo kombinace pohledu (docs/maketa-panel-hladin.md, pravidlo 9).
import type { DisplaySettings } from '../../style/types.ts';
import { LAYER_PATCH_DESCRIPTION, patchLayerState, type LayerStatePatch } from '../../style/layer-mode.ts';
import { LAYER_MODES } from '../../style/types.ts';
import { layerState } from '../../view/effective.ts';
import type { LayerStatesPatch } from '../../view/layer-panel.ts';
import type { GraphicView } from '../../view/types.ts';
import type { JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const LAYER_STATES_SCHEMA: JsonSchema = {
  type: 'object',
  description: `${LAYER_PATCH_DESCRIPTION}; null místo stavu = zruší místní úpravu vrstvy (zpět podle stylu / kombinace)`,
};

/** Změna stavu vrstvy s kontrolou tvaru a `mode` (schéma objekt `states` dovnitř nekontroluje). */
export function checkedLayerPatch(st: LayerStatePatch): LayerStatePatch {
  if (typeof st !== 'object' || st === null || Array.isArray(st))
    fail('invalid-params', 'Stav vrstvy má být objekt { visible?, locked?, mode? }');
  if (st.mode !== undefined && !LAYER_MODES.includes(st.mode))
    fail('invalid-params', `Neznámý stav vrstvy ${String(st.mode)} (normal / halftone / hidden)`);
  return st;
}

/** Pohled se změněnými stavy vrstev. */
export function withLayerStates<V extends GraphicView>(
  d: DisplaySettings,
  v: V,
  states: LayerStatesPatch,
): V {
  const next = new Map(Object.entries(v.local.layerStates ?? {}));
  for (const [id, st] of Object.entries(states)) {
    if (!d.layers[id]) fail('not-found', `Vrstva ${id} neexistuje`);
    if (st === null) next.delete(id);
    else next.set(id, patchLayerState(layerState(d, v, id), checkedLayerPatch(st)));
  }
  const { layerStates: _old, ...local } = v.local;
  return { ...v, local: next.size ? { ...local, layerStates: Object.fromEntries(next) } : local };
}
