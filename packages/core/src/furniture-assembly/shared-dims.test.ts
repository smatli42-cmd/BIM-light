// Dočasné kóty společného dílu (připomínka uživatele k A5d, Rozhodl Code A5d-9).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { setSharedTempDim, sharedTempDims } from './shared-dims.ts';
import { sharedEndGrips } from './shared-ends.ts';

const N = 'připomínka A5d (kóta dílu)';

function line() {
  const f = fixture();
  const cab = (x: number) =>
    f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x, y: 20000 },
      width: 600,
      height: 820,
      depth: 560,
      plinth: 100,
    })[0]!;
  const ids = [cab(0), cab(600)];
  const [aid] = f.run('assembly.create', { memberIds: ids });
  const [plinth] = f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
  return { f, plinth: plinth! };
}

describe(`${N}: kóty od konců dílu k hranám kusů a zapuštění soklu`, () => {
  it(`${N}: sokl má kótu u obou konců a zapuštění 0 (jako vlastní sokl) od líce korpusu`, () => {
    const { f, plinth } = line();
    const d = sharedTempDims(f.model, plinth);
    expect(d.map((x) => x.key)).toEqual(['start', 'end', 'setback']);
    expect(d[2]).toMatchObject({ dir: 'y', value: 0, ref: 'líc korpusu' });
    // Konce leží na vnějších okrajích sestavy → kóty 0, ne skok k bližší hraně kusu (připomínka 3).
    expect(d.slice(0, 2).map((x) => [x.value, x.ref])).toEqual([
      [0, 'levý okraj sestavy'],
      [0, 'pravý okraj sestavy'],
    ]);
  });

  it(`${N} 3: kóta konce se drží vnějšího okraje sestavy, i když se konec přiblíží k hraně kusu`, () => {
    const { f, plinth } = line();
    for (const v of [230, 590, 610]) {
      f.run('assembly.updateSharedPart', setSharedTempDim(f.model, plinth, 'start', v)!.params);
      const d = sharedTempDims(f.model, plinth)[0]!;
      expect([d.value, d.ref]).toEqual([v, 'levý okraj sestavy']);
    }
  });

  it(`${N}: přepsaná kóta posune konec dílu; zapuštění přepíše overhang`, () => {
    const { f, plinth } = line();
    const [g0] = sharedEndGrips(f.model, plinth);
    const set = setSharedTempDim(f.model, plinth, 'start', 230)!;
    expect(set.error).toBeNull();
    f.run('assembly.updateSharedPart', set.params);
    expect(Math.round(sharedEndGrips(f.model, plinth)[0]!.x - g0!.x)).toBe(230);
    const sb = setSharedTempDim(f.model, plinth, 'setback', 20)!;
    expect(sb.params).toEqual({ id: plinth, overhang: 20 });
  });
});
