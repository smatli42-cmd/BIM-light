// Model bez některých stěn: líc za předstěnou a strop nad ní se počítají, jako by tu předstěna nebyla.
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
  const out = { ...m, elements };
  own.set(key, out);
  return out;
}
