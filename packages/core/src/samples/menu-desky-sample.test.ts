// Scéna menu-desky (maketa-menu-nabytku 3.4–3.6): doplňky drží na bocích a příčce, nic nenaráží, kusy jsou ve výpisu.
import { describe, expect, it } from 'vitest';
import { undersideOf } from '../board-job/index.ts';
import { cabinetClashes } from '../cabinet/clash.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { buildSample, findSample } from './index.ts';

const P = 'maketa-menu-nabytku 3.6 / ukázka menu-desky';

describe(P, () => {
  const sample = findSample('menu-desky');
  if (!sample) throw new Error('chybí ukázka menu-desky');
  const m = buildSample(sample, sequentialIds());
  const by = (mark: string) => Object.values(m.cabinets).find((c) => c.mark === mark) as Cabinet;

  it(`${P}: žádný dílec nenaráží do jiného`, () => {
    expect(cabinetClashes(m).map((x) => x.message)).toEqual([]);
  });

  it(`${P}: háčky, polička a zrcadlo jsou na bocích, lišta na příčce, výřez a podpěra u horní police`, () => {
    const c = by('E1');
    const fits = (c.fittings ?? []).map((f) => `${f.kind} ${f.side ?? ''}`.trim());
    expect(fits).toEqual(expect.arrayContaining(['hook left', 'hangerRail left', 'upholstery top']));
    const names = c.boards.map((b) => b.name);
    expect(names).toEqual(expect.arrayContaining(['zrcadlo', 'polička', 'podpěra']));
    expect(c.boards.flatMap((b) => b.cutouts ?? [])).toHaveLength(1);
  });

  it(`${P}: kontejner stojí na čtyřech kolečkách a zůstal 620 mm vysoký`, () => {
    const c = by('E2');
    expect(undersideOf(c)).toMatchObject({ kind: 'caster', count: 4, height: 75 });
    expect(c.elevation + (c.corpus?.height ?? 0)).toBe(620);
  });
});
