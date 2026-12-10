// Chování vrstvy střechy v přesahu (P1, P4): pokračuje, končí u stěny, nebo jen krokve.
import type { Model } from '../model/types.ts';
import type { LayerOverhang, WallLayer } from '../wall-type/types.ts';
import { isRafterLayer } from './rafters.ts';

/**
 * Chování vrstvy v přesahu: uložené, jinak podle polohy (nad poslední nosnou vrstvou pokračuje, pod ní
 * končí). Nosná vrstva má „jen krokve“, jen když jsou to krokve (`isRafterLayer`) a nad ní je další vrstva;
 * jinak končí (jednovrstvá skladba se neořezává – fronta-pripominek PR1209-2).
 */
export function layerOverhang(
  layers: readonly WallLayer[],
  i: number,
  materials?: Model['materials'],
): LayerOverhang {
  const own = layers[i]?.overhang;
  // „Jen krokve“ bez vrstvy nad sebou nemá co nést: vrstva jde do přesahu celá.
  const above = i < layers.length - 1;
  if (own) return own === 'rafters' && !above ? 'continue' : own;
  const core = layers.map((l) => l.function).lastIndexOf('core');
  if (core < 0 || i > core) return 'continue';
  const rafters = i === core && above && isRafterLayer(materials, layers[i]);
  return rafters ? 'rafters' : 'stop';
}
