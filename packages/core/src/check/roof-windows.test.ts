import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { CheckIssue } from './walls.ts';

const N = 'fronta-nalezu-2 / DP-19: střešní okna blízko u sebe';
/** Stavební otvor okna 78/118 je široký 830 mm (rám 780 + spáry). */
const OPENING = 830;

function scene(rafter: number | null = 100) {
  const f = fixture();
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 40, refOffset: 1000 },
    rect: { a: vec(0, 0), b: vec(10000, 8000) },
  });
  if (rafter) {
    f.run('roofFrame.create', { roofId, spacing: 980 });
    const typeId = Object.values(f.model.roofFrames)[0]?.settings.rafterTypeId ?? '';
    if (f.model.beamTypes[typeId]?.width !== rafter) f.run('beamType.update', { typeId, width: rafter });
  }
  const place = (x: number, y = 2000, sill = 1800) =>
    f.run('roofWindow.place', { roofId, point: vec(x, y), sill, template: 'stresni-kyvne-78x118' })[0] ?? '';
  const issues = () => {
    const r = f.editor.query('model.check', { storeyId: f.storeyId });
    return ((r.ok ? r.data : []) as CheckIssue[]).filter((i) => i.kind === 'roofWindowGap');
  };
  return { f, place, issues };
}

describe(N, () => {
  it(`${N}: menší mezera než krokev – která okna, jaká mezera, kolik je potřeba; nic se neposune`, () => {
    const { f, place, issues } = scene();
    const ids = [place(4000), place(4000 + OPENING + 60)];
    const before = f.model;
    const [issue, ...rest] = issues();
    expect(rest).toEqual([]);
    expect(issue?.wallIds).toEqual(ids);
    const tags = ids.map((id) => f.model.slabOpenings[id]?.fill?.tag);
    expect(new Set(tags).size).toBe(2);
    for (const t of tags) expect(issue?.message).toContain(t);
    expect(issue?.message).toMatch(/jen 60 mm.*aspoň šířka krokve 100 mm/);
    expect(f.model).toBe(before);
    // Místo hlášky je v mezeře mezi okny.
    const gap = 4000 + (OPENING + 60) / 2;
    expect(Math.abs((issue?.at.x ?? 0) - gap)).toBeLessThan(1);
    expect(issue?.at.y).toBeGreaterThan(0);
    expect(issue?.at.y).toBeLessThan(2000);
  });

  it(`${N}: mezera přesně na šířku krokve a větší je v pořádku`, () => {
    for (const gap of [100, 101, 400]) {
      const { place, issues } = scene();
      place(4000);
      place(4000 + OPENING + gap);
      expect(issues(), `mezera ${gap}`).toEqual([]);
    }
  });

  it(`${N}: bez krovu platí krokev 100 mm; mezera 99,6 se nezaokrouhlí na potřebnou`, () => {
    const { place, issues } = scene(null);
    place(4000);
    place(4000 + OPENING + 99.6);
    expect(issues()[0]?.message).toMatch(/jen 99,6 mm.*aspoň šířka krokve 100 mm/);
  });

  it(`${N}: šířka se bere z krokve krovu`, () => {
    const { place, issues } = scene(140);
    place(4000);
    place(4000 + OPENING + 120);
    expect(issues()[0]?.message).toMatch(/jen 120 mm.*aspoň šířka krokve 140 mm/);
  });

  it(`${N}: okna nad sebou v jednom poli – platí i svislá mezera, překryv se nazve překryvem`, () => {
    const { f, place, issues } = scene(null);
    const low = place(4000, 2000, 1500);
    const high = place(4000, 2500, 3000);
    const placeOf = (id: string) => f.model.slabOpenings[id]?.roofPlace;
    const [a, b] = [placeOf(low), placeOf(high)];
    const gap = (b?.t ?? 0) - (a?.t ?? 0) - (a?.height ?? 0);
    expect(gap).toBeGreaterThan(100);
    expect(issues()).toEqual([]);
    f.run('roofWindow.update', { id: high, sill: 2300 });
    expect(issues()[0]?.message).toMatch(/se .*překrývají|jen .* mm/);
  });

  it(`${N}: okna v různých rovinách se neporovnávají`, () => {
    const { place, issues } = scene();
    place(4000);
    place(4000, 6000);
    expect(issues()).toEqual([]);
  });
});
