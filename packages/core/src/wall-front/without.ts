// Model bez některých stěn: líc za předstěnou a strop nad ní se počítají, jako by tu předstěna nebyla.
import { watchLike } from '../memo/model-parts.ts';
import type { Id } from '../ids/index.ts';
import { recentModels } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';

/** Jen poslední modely: historie Zpět drží všechny a s každým by v paměti zůstala i geometrie bez předstěny. */
const made = recentModels<Model>();

/** Stejné stěny téhož modelu dají stejný objekt, výpočty nad ním se tedy nezopakují. */
export function withoutWalls(m: Model, ids: readonly Id[]): Model {
  if (!ids.length) return m;
  const own = made(m);
  const key = [...ids].sort().join('|');
  const hit = own.get(key);
  if (hit) return hit;
  const gone = new Set(ids);
  const elements = Object.fromEntries(Object.entries(m.elements).filter(([id]) => !gone.has(id)));
  // Kopie i s vlastnostmi čtenými až na vyžádání: `{ ...m }` by v modelu, který zapisuje čtení, přečetl všechno
  // a řez s předstěnou by se přepočítal po každé změně pohledu nebo výkresu.
  const copy = Object.defineProperties(
    {},
    {
      ...Object.getOwnPropertyDescriptors(m),
      elements: { value: elements, enumerable: true, configurable: true, writable: true },
    },
  ) as Model;
  const out = watchLike(m, copy);
  own.set(key, out);
  return out;
}
