// Rozsah skladby = konstrukční zobrazení (koncepce rozhraní 2 G, položka 9; Archicad Partial Structure Display,
// návrh nastavení zobrazení 2.5 a Rozhodl Code 9): volba `scope` položky „Skladba v řezu“ stěny, desky a střechy.
// Je ve stylu a místně v pohledu, platí v půdorysu i v řezu; model, 3D a výkazy se nemění.
import type { Model } from '../model/types.ts';
import type { Roof } from '../roof/types.ts';
import type { Slab } from '../slab/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { LayerFunction } from '../wall-type/types.ts';
import { wallProperties } from '../wall-props/resolve.ts';
import type { Wall } from '../wall/types.ts';

/**
 * Celá skladba, bez povrchů, jen jádro, jen jádro nosných (plán stěn Z7: nenosné prvky se nekreslí,
 * jako Archicad „Core of Load-Bearing Elements Only“).
 */
export const LAYER_SCOPES = ['all', 'no-finish', 'core', 'bearing-core'] as const;
export type LayerScope = (typeof LAYER_SCOPES)[number];

/** Druhy prvků se skladbou vrstev (položky `wall.*`, `slab.*`, `roof.*` ze šablony layered/items.ts). */
export type LayeredKind = 'wall' | 'slab' | 'roof';
export const LAYERED_KINDS: readonly LayeredKind[] = ['wall', 'slab', 'roof'];

/** Rozsah skladby prvku v pohledu; null = položka „Skladba v řezu“ je skrytá (řezaná plocha se nekreslí). */
export function scopeOf(g: ElementGraphics, kind: LayeredKind): LayerScope | null {
  const item = g.item(`${kind}.composition`);
  return item ? ((item.options.scope as LayerScope | undefined) ?? 'all') : null;
}

const KEEPS: Readonly<Record<LayerScope, (f: LayerFunction) => boolean>> = {
  all: () => true,
  'no-finish': (f) => f !== 'finish',
  core: (f) => f === 'core',
  'bearing-core': (f) => f === 'core',
};

/**
 * Vrstvy, které rozsah ukazuje. Skladba, ze které by nezbylo nic (dlažba bez jádra), se kreslí celá.
 * `functions` = funkce vrstev celé skladby, ne jen těch, které řez zrovna protíná.
 */
export function keptLayers<T>(
  items: readonly T[],
  fn: (t: T) => LayerFunction,
  scope: LayerScope,
  functions: readonly LayerFunction[] = items.map(fn),
): readonly T[] {
  const keep = KEEPS[scope];
  return scope === 'all' || !functions.some(keep) ? items : items.filter((t) => keep(fn(t)));
}

function loadBearing(model: Model, el: Wall | Slab | Roof): boolean {
  if (el.category === 'wall') return wallProperties(model, el).loadBearing;
  if (el.category === 'slab') return model.slabTypes[el.typeId]?.loadBearing ?? true;
  return true;
}

/** Kreslí rozsah skladby prvek vůbec? „Jen jádro nosných“ vynechá nenosné stěny a desky. */
export const scopeShows = (model: Model, el: Wall | Slab | Roof, g: ElementGraphics): boolean =>
  scopeOf(g, el.category as LayeredKind) !== 'bearing-core' || loadBearing(model, el);
