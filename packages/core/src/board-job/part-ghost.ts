// Vlastní tvar konzole v náhledu: typ dílu založí příkaz až klikem, náhled ho proto potřebuje předem. Pro týž model
// a šablonu se počítá jednou, ne při každém pohybu myši.
import { partTypeOfTemplate } from '../commands/cabinet/part-type.ts';
import type { Id } from '../ids/index.ts';
import { MAIN_MODEL, type Model } from '../model/types.ts';

interface Typed {
  readonly model: Model;
  readonly typeId?: Id;
}
const cache = new WeakMap<Model, Map<string, Typed>>();

/** Model, ve kterém typ konzole ze šablony je; neznámá šablona = obyčejná konzole. */
export function withSupportType(m: Model, template: string): Typed {
  const mine = cache.get(m) ?? new Map<string, Typed>();
  cache.set(m, mine);
  const have = mine.get(template);
  if (have) return have;
  let n = 0;
  let got: Typed = { model: m };
  try {
    got = partTypeOfTemplate(
      m,
      { newId: () => `nahled-${n++}`, variant: MAIN_MODEL },
      'shelfSupport',
      { template },
      'part',
    );
  } catch {
    // Chybu šablony řekne příkaz po kliku.
  }
  mine.set(template, got);
  return got;
}
