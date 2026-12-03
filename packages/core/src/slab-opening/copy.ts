// Kopie otvoru v desce (revize 07-1, 18-2): jedno místo pro posun i otočení výběru a pro slabOpening.move.
import type { Id } from '../ids/index.ts';
import type { SlabOpening } from './types.ts';

/**
 * Kopie otvoru s novým id. Otvor, který vyřízlo schodiště: kopíruje-li se schodiště zároveň (je v mapě
 * původní → kopie), patří kopie otvoru kopii schodiště; jinak je kopie samostatný ruční otvor a odkaz na
 * generátor nenese – dřív ji přepočet schodiště vrátil na místo originálu a v desce byly dva otvory přes sebe.
 */
export function copiedSlabOpening(o: SlabOpening, id: Id, map?: ReadonlyMap<Id, Id>): SlabOpening {
  const { generator, ...rest } = o;
  const owner = generator ? map?.get(generator.generatorId) : undefined;
  return { ...rest, id, ...(generator && owner ? { generator: { ...generator, generatorId: owner } } : {}) };
}
