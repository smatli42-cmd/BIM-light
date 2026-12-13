// Šrafy jako vrstva stromu (etapa H1c, pokyn uživatele 13. 12.; Revit V/G › Cut / Surface Patterns): uzly
// Šrafy › Šrafy řezu a Šrafy › Povrchové šrafy nemají prvky, jejich stav (Normální / Šedá / Skrytá) platí
// pro šrafy všech viditelných prvků. Funkce grafiky z toho udělá „proč“ šrafy (style/hatch-graphics.ts).
import type { Id } from '../ids/index.ts';
import { layerPath } from '../style/layer-tree.ts';
import { HATCH_LAYER_KEYS } from '../style/presets/layer-tree.ts';
import { LEVEL_NAMES, type Reason } from '../style/reason.ts';
import type { DisplaySettings, Layer } from '../style/types.ts';
import { comboLayerState, layerState, treeLayerState } from './effective.ts';
import type { GraphicView } from './types.ts';

/** Šrafy řezu, nebo povrchové šrafy. */
export type HatchPart = keyof typeof HATCH_LAYER_KEYS;

/** Šrafy jiné než normální: skryté, nebo šedé, a která vrstva o tom rozhodla. */
export interface HatchLayerMode {
  readonly mode: 'hidden' | 'halftone';
  readonly why: Reason;
}

const byKey = new WeakMap<Readonly<Record<Id, Layer>>, Map<string, Layer | null>>();

/** Uzel stromu podle stálého klíče (projekt bez uzlu = šrafy se řídí jen svými prvky). */
function nodeOf(display: DisplaySettings, key: string): Layer | null {
  let m = byKey.get(display.layers);
  if (!m) byKey.set(display.layers, (m = new Map()));
  let hit = m.get(key);
  if (hit === undefined) {
    hit = Object.values(display.layers).find((l) => l.key === key) ?? null;
    m.set(key, hit);
  }
  return hit;
}

/** Stav uzlu šraf v pohledu; null = normální (nebo uzel v projektu chybí). */
export function hatchLayerMode(
  display: DisplaySettings,
  view: GraphicView,
  part: HatchPart,
): HatchLayerMode | null {
  // Ve 3D strom Šrafy není (Rozhodl Code H1c-32): povrchové šrafy tam řídí volba 3D pohledu, ne vrstva.
  if ('renderMode' in view) return null;
  const node = nodeOf(display, HATCH_LAYER_KEYS[part]);
  if (!node) return null;
  const st = treeLayerState(display, view, node.id);
  if (st.visible && !st.halftone) return null;
  const mode = st.visible ? 'halftone' : 'hidden';
  // Rozhodla první vrstva po cestě (Povrchové šrafy, pak Šrafy), která má ten stav.
  const hit = (id: Id) => {
    const own = layerState(display, view, id);
    return mode === 'hidden' ? !own.visible : !!own.halftone;
  };
  const layer = layerPath(display, node.id).find((l) => hit(l.id)) ?? node;
  const combo = comboLayerState(display, view, layer.id);
  const local = mode === 'hidden' ? combo.visible : !combo.halftone;
  const level = local ? 4 : 2;
  const where = local ? 'úprava pohledu' : 'kombinace vrstev stylu';
  const name = mode === 'hidden' ? 'skrytá' : 'šedá';
  return {
    mode,
    why: { level, levelName: LEVEL_NAMES[level], source: `vrstva ${layer.name} – ${name} (${where})` },
  };
}
