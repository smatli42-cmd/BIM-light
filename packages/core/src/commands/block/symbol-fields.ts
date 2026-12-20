// Pole bloku účelu Značka (návrh Značky 2D, kap. 11): kategorie (ve formátu od Z1) a směr kresby.
import type { Block2D, SymbolDirection } from '../../block/types.ts';
import { SYMBOL_DIRECTIONS } from '../../block/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { customCategory } from '../../symbol/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const CATEGORY: JsonSchema = { ...S.id, description: 'kategorie značek (model.symbolCategories)' };
export const DIRECTION: JsonSchema = S.enumOf(
  SYMBOL_DIRECTIONS,
  'směr kresby značky: top = shora, elevation = pohled',
);

/**
 * Kategorie a směr pro blok `b` (už s novým účelem a jednotkami). Značka má kategorii vždy (výchozí Vlastní
 * podle druhu); kategorie musí patřit oddílu druhu. Jiný účel pole nemá.
 */
export function symbolFields(
  m: Model,
  b: Block2D,
  p: { category?: Id; direction?: SymbolDirection },
  old?: Block2D,
): Partial<Block2D> {
  if (b.purpose !== 'symbol') {
    if (p.category || p.direction) fail('invalid', 'Kategorie a směr jsou jen u bloku účelu Značka');
    return {};
  }
  const unitsChanged = old && old.units !== b.units;
  const wanted = p.category ?? (unitsChanged ? undefined : old?.category) ?? customCategory(b.units);
  const c = m.symbolCategories?.[wanted] ?? fail('not-found', `Kategorie značek ${wanted} neexistuje`);
  if (c.kind !== b.units)
    fail('invalid', `Kategorie „${c.name}“ patří ${c.kind === 'model' ? 'modelovým' : 'výkresovým'} značkám`);
  const direction = p.direction ?? b.direction;
  return { category: c.id, ...(direction && { direction }) };
}
