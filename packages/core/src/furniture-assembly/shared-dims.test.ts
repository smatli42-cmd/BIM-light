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
  it(`${N}: sokl má kótu u obou konců a zapuštění 50 od líce korpusu`, () => {
    const { f, plinth } = line();
    const d = sharedTempDims(f.model, plinth);
    expect(d.map((x) => x.key)).toEqual(['start', 'end', 'setback']);
    expect(d[2]).toMatchObject({ dir: 'y', value: 50, ref: 'líc korpusu' });
    // Konec leží na hraně krajního kusu → kóta měří k nejbližší další hraně (spoj kusů, 600 mm).
    expect(d[0]!.value).toBe(600);
  });

  it(`${N}: přepsaná kóta posune konec dílu; zapuštění přepíše overhang`, () => {
    const { f, plinth } = line();
    const [g0] = sharedEndGrips(f.model, plinth);
    const set = setSharedTempDim(f.model, plinth, 'start', 650)!;
    expect(set.error).toBeNull();
    f.run('assembly.updateSharedPart', set.params);
    expect(Math.round(g0!.x - sharedEndGrips(f.model, plinth)[0]!.x)).toBe(50);
    const sb = setSharedTempDim(f.model, plinth, 'setback', 20)!;
    expect(sb.params).toEqual({ id: plinth, overhang: 20 });
  });
});
