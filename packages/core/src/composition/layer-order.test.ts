// Pořadí vrstev: editor je vypisuje vně → uvnitř, data, příkazy, dotazy pro AI a výkazy dál od vnitřní / spodní strany
// (docs/maketa-editor-typu-ostatni.md, část 1: „data beze změny“).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry, Editor } from '../commands/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { wallTypeList } from '../queries/wall-types.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { TYPES_SOURCE } from '../schedule/source-types.ts';
import { defaultSchedules } from '../schedule/defaults.ts';

const P = 'maketa-editor-typu-ostatni 1';
const INSIDE_OUT = ['Omítka', 'Zdivo keramické', 'Tepelná izolace EPS', 'Omítka silikonová'];

describe(P, () => {
  const m: Model = buildSample(findSample('editor-typu-skladby') as Sample, sequentialIds());
  const s1 = Object.values(m.wallTypes).find((t) => t.mark === 'S1')!;
  const names = (x: Model) =>
    x.compositions[s1.bands[0]!.compositionId!]!.layers.map((l) => x.materials[l.materialId]?.name);

  it(`${P}: dotaz pro AI i výkaz typů berou vrstvy zevnitř ven, stejně jako data`, () => {
    const rows = wallTypeList.run(m, {}) as {
      id: string;
      bands: { layers: { material: string }[] }[];
    }[];
    expect(names(m)).toEqual(INSIDE_OUT);
    expect(rows.find((r) => r.id === s1.id)?.bands[0]?.layers.map((l) => l.material)).toEqual(INSIDE_OUT);
    const def = Object.values(defaultSchedules()).find((d) => d.source === 'wall-types')!;
    const row = TYPES_SOURCE.rows(m, def).find((r) => r['mark'] === 'S1');
    expect(String(row?.['composition']).split(' + ')[0]).toMatch(/^Omítka 10/);
  });

  it(`${P}: index 0 v příkazech je vnitřní vrstva`, () => {
    const editor = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9) });
    const compositionId = s1.bands[0]!.compositionId!;
    expect(editor.execute('composition.splitLayer', { compositionId, layerIndex: 0 }).ok).toBe(true);
    expect(names(editor.model).slice(0, 3)).toEqual(['Omítka', 'Omítka', 'Zdivo keramické']);
  });
});
