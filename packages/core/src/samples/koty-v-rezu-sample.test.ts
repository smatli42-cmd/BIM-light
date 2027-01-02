// Ukázka ?ukazka=koty-v-rezu (přání z praxe 2. 1. 2027): každá kóta ukázky platí a má svůj cíl.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { levelZ } from '../level-dim/index.ts';
import { sectionDimPoints } from '../section-dim/index.ts';
import { buildSample, findSample } from './index.ts';

describe('ukázka / koty-v-rezu', () => {
  it('přání z praxe 2027-01-02 / kóty v řezu: ukázka má kótu konce střechy, kaslíku, štítu, spádu, krokve a hřebene', () => {
    const m = buildSample(findSample('koty-v-rezu')!, sequentialIds());
    expect(checkIntegrity(m)).toEqual([]);
    const kinds = Object.values(m.sections).flatMap((s) => {
      const dims = Object.values(m.sectionDims).filter((d) => d.sectionId === s.id);
      for (const d of dims) expect(sectionDimPoints(m, s, d)).not.toBeNull();
      const levels = Object.values(m.levelDims).filter((d) => d.sectionId === s.id);
      for (const d of levels) expect(levelZ(m, d.ref, { s, u: d.at })).not.toBeNull();
      const all = [...dims.map((d) => d.orientation), ...levels.map((d) => d.ref.kind)];
      return all.length ? [`${s.name}: ${all.sort().join(', ')}`] : [];
    });
    expect(kinds).toEqual([
      'Řez podkroví: aligned, edge, horizontal, layer, layer',
      'Pohled na štít: aligned, edge',
      'Pohled na okap: edge, horizontal',
    ]);
  });
});
