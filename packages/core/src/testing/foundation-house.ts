// Dům z makety základů pro testy (samples/foundation-house.ts) s příkazy a dotazy registru.
import { foundationHouse } from '../samples/foundation-house.ts';
import type { SampleContext } from '../samples/types.ts';
import { fixture } from './fixture.ts';

export function bareHouse() {
  const f = fixture();
  const c = {
    run: (name: string, params: Record<string, unknown>) => [...f.run(name, params)],
    get model() {
      return f.model;
    },
    storeyId: f.storeyId,
    viewId: f.viewId,
    type: f.type,
  } as unknown as SampleContext;
  const ids = foundationHouse(c);
  return Object.assign(f, ids, {
    query(name: string, params: Record<string, unknown>): unknown {
      const r = f.editor.query(name, params);
      if (!r.ok) throw new Error(r.error.message);
      return r.data;
    },
  });
}
