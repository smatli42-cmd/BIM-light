// Jak se kus jmenuje v panelech: místo v lince nese dál jméno skříňky, ze které vzniklo (Vrátit skříňku ho použije), ale
// ukazuje se jako myčka, prázdné jako místo pro ni.
import type { Cabinet } from '../cabinet/types.ts';
import { slotOf } from '../item/mount-types.ts';
import type { Model } from '../model/types.ts';

export function shownName(m: Model, c: Cabinet): string {
  if (!c.corpus?.bay) return c.name;
  const full = Object.values(m.items ?? {}).some((it) => slotOf(it)?.cabinetId === c.id);
  return full ? 'Myčka' : 'Místo pro myčku';
}
