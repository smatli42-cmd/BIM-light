// Plochá střecha změněná na nosnou desku nebo podlahu (RV-96): vpusti a kačírkový pás patří střeše, jinak by je výkaz
// dál počítal. Spád zůstane uložený, u jiné funkce se nepoužije.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putElements, removeDrains } from '../model/update.ts';
import type { Slab } from '../slab/types.ts';

/** Bývalé střechy `ids` bez vpustí a kačírkového pásu; `note` = co zmizelo. */
export function withoutRoofParts(m: Model, ids: readonly Id[]): { model: Model; note?: string } {
  const slabs = ids
    .map((id) => m.elements[id])
    .filter((s): s is Slab => s?.category === 'slab' && s.slabFunction !== 'roof');
  const own = new Set(slabs.map((s) => s.id));
  const drains = Object.values(m.drains).filter((d) => own.has(d.hostId));
  const strips = slabs.filter((s) => s.edgeStrip);
  if (!drains.length && !strips.length) return { model: m };
  const gone = [
    ...(drains.length ? [`vpusti (${drains.length})`] : []),
    ...(strips.length ? ['kačírkový pás'] : []),
  ];
  const model = removeDrains(
    putElements(
      m,
      strips.map(({ edgeStrip: _e, ...s }) => s),
    ),
    drains.map((d) => d.id),
  );
  return { model, note: `Deska už není střecha: smazáno – ${gone.join(' a ')}. Zpět je vrátí.` };
}
