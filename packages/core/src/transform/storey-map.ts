// Kam patří kopie výběru z víc podlaží (Revit „Vložit zarovnaně na podlaží“ u modelu přes víc úrovní): nejnižší
// podlaží výběru jde na cílové, vyšší na podlaží nad ním. Dřív se dům vybraný celý vložil naskládaný do jednoho
// podlaží. Je-li cílové podlaží mezi podlažími výběru, zůstane každý prvek na svém.
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { itemOf, itemStorey } from '../rules/items.ts';

/** Podlaží výběru → podlaží kopie. */
export type StoreyMap = ReadonlyMap<Id, Id>;

/** Podlaží stejné budovy odspodu. */
const levelsOf = (m: Model, storeyId: Id): Id[] =>
  Object.values(m.storeys)
    .filter((s) => s.buildingId === m.storeys[storeyId]?.buildingId)
    .sort((a, b) => a.elevation - b.elevation)
    .map((s) => s.id);

export function storeyMap(m: Model, ids: readonly Id[], targetId: Id): StoreyMap {
  const used = new Set<Id>();
  for (const id of ids) {
    const it = itemOf(m, id);
    const home = it && itemStorey(m, it);
    if (home) used.add(home);
  }
  const low = [...used].sort((a, b) => (m.storeys[a]?.elevation ?? 0) - (m.storeys[b]?.elevation ?? 0))[0];
  if (!low || used.size === 1) return new Map([...used].map((s) => [s, targetId]));
  if (used.has(targetId)) return new Map([...used].map((s) => [s, s]));
  const [from, to] = [levelsOf(m, low), levelsOf(m, targetId)];
  const shift = to.indexOf(targetId) - from.indexOf(low);
  return new Map(
    [...used].map((s) => {
      const place = to[from.indexOf(s) + shift];
      const [name, over] = [m.storeys[s]?.name ?? '', m.storeys[targetId]?.name ?? ''];
      return [
        s,
        place ??
          fail(
            'invalid',
            `Výběr sahá i do podlaží „${name}“, ale nad podlažím „${over}“ tolik podlaží není – ` +
              'nejdřív je založ, nebo vyber prvky jen z jednoho podlaží.',
          ),
      ];
    }),
  );
}
