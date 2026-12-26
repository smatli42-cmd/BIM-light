// Scéna menu-desky (maketa-menu-nabytku 3.4–3.6): doplňky drží na bocích a příčce, nic nenaráží, kusy jsou ve výpisu.
import { describe, expect, it } from 'vitest';
import { undersideOf } from '../board-job/index.ts';
import { cabinetClashes } from '../cabinet/clash.ts';
import { sequentialIds } from '../ids/index.ts';
import { cabinetPartsQuery } from '../queries/cabinet-parts.ts';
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

  it(`${P}: podpěra, zrcadlo, háčky, lišta a kolečka jsou ve výpisu`, () => {
    type Row = { name: string; count: number };
    const list = cabinetPartsQuery.run(m, {}) as { mark: string; parts: Row[]; fittings: Row[] }[];
    const names = (mark: string, what: 'parts' | 'fittings') =>
      list.find((x) => x.mark === mark)?.[what].map((r) => `${r.count}× ${r.name.toLowerCase()}`);
    expect(names('E1', 'parts')).toEqual(expect.arrayContaining(['1× podpěra', '1× zrcadlo', '1× polička']));
    expect(names('E1', 'fittings')).toEqual(expect.arrayContaining(['3× háček', '1× věšáková lišta 300 mm']));
    expect(names('E2', 'fittings')).toEqual(expect.arrayContaining(['4× kolečko otočné']));
  });
});
