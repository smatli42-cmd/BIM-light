// Otisk částí modelu smí držet nejvýš poslední model: historie, dávka AI i zátěžová zkouška udělají v jedné úloze
// desítky modelů a paměť by s každým krokem rostla. Test je tady, protože jádro nástroje Node nesmí používat.
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import type { Model } from '../../core/src/model/types.ts';
import { fixture } from '../../core/src/testing/fixture.ts';
import { TrackedCache } from '../../core/src/solids-3d/scene-track.ts';
import { readValue } from '../../core/src/memo/read-value.ts';
import { partsStamp } from '../../core/src/plan-cover/remember.ts';

setFlagsFromString('--expose-gc');
const gc = runInNewContext('gc') as () => void;
const used = (): number => (gc(), process.memoryUsage().heapUsed / 1e6);

describe('základy 35: paměť výpočtů nábytku', () => {
  it('základy 35: řada úprav v jedné úloze nedrží v paměti všechny předchozí modely', () => {
    const base = fixture().model;
    const before = used();
    // Každý model nese asi 2 MB dat navíc; po 40 krocích by držené modely zabraly přes 60 MB.
    for (let i = 0; i < 40; i++)
      partsStamp({ ...base, dimensions: { big: new Array(250_000).fill(i) } } as unknown as Model, 'own');
    expect(used() - before).toBeLessThan(20);
  });

  it('základy 35: zapamatovaný výsledek kusu nedrží model, ze kterého se počítal', async () => {
    const cache = new TrackedCache<number>();
    const compute = (): WeakRef<Model> => {
      const m: Model = { ...fixture().model };
      cache.begin();
      cache.take(m, 'kus', { key: [], seen: ['roof'], keep: (_, next) => next }, (x) => {
        // Všechny způsoby čtení: výčet prvků, záznam podle id, celá tabulka, mezivýsledek.
        void x.items['nic'];
        void x.wallTypes;
        return Object.keys(x.elements).length + readValue(x, 'počet', (y) => Object.keys(y.rooms).length);
      });
      return new WeakRef(m);
    };
    const model = compute();
    await new Promise((done) => setTimeout(done, 0));
    gc();
    expect(model.deref()).toBeUndefined();
    cache.begin();
  });
});
