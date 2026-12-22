// Pořadí členů sestavy a jejich podřízené označení A10.1, A10.2… (A5, Rozhodl Code 12 a A5-2): spodní řada před
// horní (pásy výšky po 300 mm: skříňky na zemi, pak paravan na stole, horní skříňky), v ní zleva doprava při
// pohledu na čela. Linka do L a U jde řadu za řadou přes rohy, ostrůvek řadu po řadě (navrh-nozky, etapa 2).
// Označení se ukládá u člena (čtou ho výkres, výpis i popisky) a přepočítá se po každém příkazu (follow.ts).
import type { Cabinet } from '../cabinet/types.ts';
import { cabinetTypeKeys } from '../furniture/type-key.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { membersByAxis } from './members.ts';
import { alongPath, rowOf } from './shared-range.ts';
import type { FurnitureAssembly } from './types.ts';

/** Členové v pořadí označení. */
export function orderedMembers(m: Model, a: FurnitureAssembly): Cabinet[] {
  const bands = new Map<number, Cabinet[]>();
  for (const c of membersByAxis(m, a)) bands.set(rowOf(m, c), [...(bands.get(rowOf(m, c)) ?? []), c]);
  return [...bands.values()].flatMap((cabs) => alongPath(m, a, cabs));
}

/** Podřízená označení členů (id → A10.1…); stejné kusy sestavy mají stejné (označení po druzích). */
export function memberMarks(m: Model, a: FurnitureAssembly): Map<Id, string> {
  const keys = cabinetTypeKeys(m);
  const numbers = new Map<string, number>();
  const out = new Map<Id, string>();
  for (const c of orderedMembers(m, a)) {
    const key = keys.get(c.id) ?? c.id;
    const n = numbers.get(key) ?? numbers.size + 1;
    numbers.set(key, n);
    out.set(c.id, `${a.mark}.${n}`);
  }
  return out;
}
