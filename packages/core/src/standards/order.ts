// Pořadí převzatých položek: patří cíli, nové jdou na konec v pořadí, jaké mají ve zdroji (styly v přepínači,
// kategorie značek v oddílu, složky pohledů a výkresů).
import { putDef, recordsOf, SLOT_RULES, type Def } from '../clipboard/def-rules.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

const ORDERED = Object.keys(SLOT_RULES).filter((slot) => SLOT_RULES[slot]?.keep?.includes('order'));
const orderOf = (r: Def) => (r['order'] as number | undefined) ?? -1;

/** Model po převzetí s novými položkami `added` na konci pořadí cíle `before`. */
export function withNewLast(m: Model, before: Model, added: readonly Id[]): Model {
  let out = m;
  for (const slot of ORDERED) {
    const scope = SLOT_RULES[slot]?.orderIn ?? (() => '');
    const fresh = added.flatMap((id) => recordsOf(m, slot)[id] ?? []).sort((a, b) => orderOf(a) - orderOf(b));
    const next = new Map<string, number>();
    for (const r of Object.values(recordsOf(before, slot)))
      next.set(scope(r), Math.max(next.get(scope(r)) ?? 0, orderOf(r) + 1));
    for (const r of fresh) {
      const order = next.get(scope(r)) ?? 0;
      next.set(scope(r), order + 1);
      out = putDef(out, slot, { ...r, order });
    }
  }
  return out;
}
