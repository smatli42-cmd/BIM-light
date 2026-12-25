// Návaznost zateplení a vrstev stěny na okno (pokyn uživatele 2026-11-30, etapa O1; česká praxe ETICS: izolace
// v ostění přesahuje přes rám 20–30 mm): nastavení typu a přepis u otvoru. Co se kam zalomí, počítá reveal/.
import type { Model } from '../model/types.ts';
import type { RevealWrap } from '../window/types.ts';
import type { Opening } from './types.ts';

/** Výchozí přetažení zateplení přes rám (mm). */
export const DEFAULT_INSULATION_OVERLAP = 30;

/** Nastavené přetažení: instance > typ > 30 mm (bez ohledu na stěnu); bezrámové okno 0 (rám kryje ostění). */
export function insulationOverlapSetting(model: Model, o: Opening): number {
  const t = o.fill ? model.windowTypes[o.fill.typeId] : undefined;
  if (t?.frameless && t.kind === 'window') return 0;
  return o.fill?.insulationOverlap ?? t?.insulationOverlap ?? DEFAULT_INSULATION_OVERLAP;
}

/** Nejmenší tloušťka izolace v ostění: instance > typ > 0 (= stejná jako přetažení); bezrámové okno 0. */
export function insulationRevealSetting(model: Model, o: Opening): number {
  const t = o.fill ? model.windowTypes[o.fill.typeId] : undefined;
  if (t?.frameless && t.kind === 'window') return 0;
  return o.fill?.insulationReveal ?? t?.insulationReveal ?? 0;
}

/** Napojení vrstev vně / uvnitř: instance > typ > podle stěny. */
export function revealWrapSetting(model: Model, o: Opening, side: 'exterior' | 'interior'): RevealWrap {
  const t = o.fill ? model.windowTypes[o.fill.typeId] : undefined;
  return o.fill?.revealWrap?.[side] ?? t?.revealWrap?.[side] ?? 'wall';
}
