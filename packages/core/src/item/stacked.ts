// Sušička na pračce (volba Na sobě se sušičkou): v modelu jeden kus, ve výkrese, výpisu a počtu dva stroje.
import type { Model } from '../model/types.ts';
import { builtinOf } from './template-for.ts';
import { DRYER } from './templates/laundry.ts';
import type { Item } from './types.ts';

/** Stojí na pračce sušička? */
export const hasDryerOnTop = (m: Model, it: Item): boolean =>
  builtinOf(m.itemTypes?.[it.typeId]?.source) === 'washer' && Number(it.params['stack'] ?? 0) !== 0;

/** Zkratka a přípojky horní sušičky. */
export const STACKED_DRYER = {
  label: DRYER.appliance?.label ?? '',
  connections: DRYER.appliance?.connections ?? [],
} as const;
