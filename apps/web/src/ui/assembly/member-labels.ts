// Kusy sestavy v nabídkách: stejné kusy mají ve výkresu i výpisu stejné označení (A10.1 dvakrát), v nabídce se ale
// musí dát rozeznat, proto dostanou pořadí v řadě.
import type { Id } from '@bim-light/core';

/** Označení kusů pro nabídku; opakované dostane pořadí („A10.1 (1. kus)“). */
export function memberLabels(marks: ReadonlyMap<Id, string>): [Id, string][] {
  const all = [...marks.values()];
  const seen = new Map<string, number>();
  return [...marks].map(([id, mark]) => {
    const n = (seen.get(mark) ?? 0) + 1;
    seen.set(mark, n);
    return [id, all.filter((x) => x === mark).length > 1 ? `${mark} (${n}. kus)` : mark];
  });
}
