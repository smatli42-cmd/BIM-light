// Stínění a vadný soubor (fronta K6-2: vadný prvek neshodí zbytek programu): stěna odkazuje na typ, který v projektu není.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import { shadingSetup } from '../../testing/shading-fixture.ts';
import { shadingSummary, shadingWarnings } from './describe.ts';
import { shadingDetail } from './detail.ts';
import { facadeWindows } from './facade.ts';

const T = 'fronta K6-2 / stínění a stěna bez typu';
type Setup = ReturnType<typeof shadingSetup>;
const broken = (s: Setup): Model => ({
  ...s.f.model,
  elements: { ...s.f.model.elements, [s.w]: { ...s.wall(), typeId: 'neni' } as never },
});

describe(T, () => {
  it(`${T}: Vlastnosti, upozornění ani hledání fasády nespadnou, okno jen nemá kastlík`, () => {
    const s = shadingSetup();
    for (const shading of [null, { kind: 'Z-90' } as const]) {
      s.shade(shading);
      const m = broken(s);
      expect(shadingDetail(m, s.op())).toBeNull();
      expect(shadingWarnings(m, s.op())).toEqual([]);
      expect(shadingSummary(m, s.op())).toBeNull();
      expect(facadeWindows(m, s.id)).toEqual({ ids: [], skipped: [] });
    }
  });

  it(`${T}: fasáda zdravé stěny se najde dál, okno v poškozené stěně do ní nepatří`, () => {
    const s = shadingSetup();
    const path = { kind: 'line', start: vec(0, 20000), end: vec(8000, 20000) };
    const [w] = s.f.run('wall.create', { storeyId: s.f.storeyId, typeId: s.wall().typeId, path });
    const [id] = s.f.run('window.place', { wallId: w, typeId: s.t, offset: 2500, sill: 100 });
    expect(facadeWindows(s.f.model, id as string).ids).toHaveLength(2);
    // Stejný typ i směr, jen souřadnice nejsou čísla.
    const bad = { ...s.wall(), path: { ...s.wall().path, end: vec(NaN, 0) } };
    const m = { ...s.f.model, elements: { ...s.f.model.elements, [s.w]: bad } };
    expect(facadeWindows(m, id as string)).toEqual({ ids: [id], skipped: [] });
  });
});
