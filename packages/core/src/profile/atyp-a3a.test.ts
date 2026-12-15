// Profily – knihovna projektu a editor profilu v jádře (navrh-atyp-nabytek-2 kap. 5 A3 příklady 1, 6, 8; 3.2,
// Rozhodl Code 4; akceptační list docs/STAV-nabytek-atyp.md A3a).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { contourBox } from './contour.ts';
import { paramContour } from './param.ts';
import { profileContour, profileFaceArea, profileSize } from './profile.ts';
import type { Contour, ProfileDef } from './types.ts';

const P = 'navrh-atyp-nabytek-2 / A3a';

const box = (x0: number, y0: number, x1: number, y1: number) => ({
  points: [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ],
});

function lib() {
  const f = fixture();
  const prof = (id: string) => f.model.profiles[id] as ProfileDef;
  const contour = (id: string) => profileContour(prof(id));
  const err = (name: string, params: unknown) => {
    const r = f.editor.execute(name, params);
    return r.ok ? null : r.error.message;
  };
  return { f, prof, contour, err };
}

describe(`${P} – parametrické tvary`, () => {
  it(`${P} 3.2: ovál, jekl s otvorem a kruh mají správný obalový rozměr a plochu`, () => {
    expect(contourBox(paramContour('oval', { b: 15, h: 30 }))).toEqual({ x0: 0, y0: 0, x1: 15, y1: 30 });
    const rhs = paramContour('rhs', { b: 40, h: 40, t: 2 });
    expect(rhs.holes?.length).toBe(1);
    const area = profileFaceArea({ id: 'x', name: 'x', shape: { kind: 'drawn', contour: rhs } });
    expect(area).toBeCloseTo(40 * 40 - 36 * 36, 3);
    const round = profileFaceArea({
      id: 'r',
      name: 'r',
      shape: { kind: 'param', form: 'round', dims: { d: 25 } },
    });
    expect(round).toBeCloseTo(Math.PI * 12.5 * 12.5, 0);
  });
});

describe(`${P} – knihovna projektu`, () => {
  it(`${P} příklad 1: vlys ze šablony, celková šířka 70 → 60 protáhne tvar a drážka u hrany zůstane 10 mm`, () => {
    const { f, prof, contour } = lib();
    const [id] = f.run('profile.create', { template: 'vlys-70x20', name: 'Vlys 60' });
    expect(prof(id as string).name).toBe('Vlys 60');
    expect(profileSize(prof(id as string))).toEqual({ width: 70, height: 20 });
    f.run('profile.setDimValue', { profileId: id, dimId: 'width', value: 60 });
    expect(profileSize(prof(id as string))).toEqual({ width: 60, height: 20 });
    const xs = contour(id as string).points.map((p) => p.x);
    expect([...new Set(xs)].sort((a, b) => a - b)).toEqual([0, 50, 60]);
    f.editor.undo();
    expect(profileSize(prof(id as string)).width).toBe(70);
  });

  it(`${P} 3.2: řídicí kóta mezi body – nové číslo posune stranu b, převrácení tvaru se odmítne`, () => {
    const { f, prof, contour, err } = lib();
    const [id] = f.run('profile.create', { template: 'vlys-70x20' });
    // Hloubka drážky: od bodu (60, 6) k bodu (70, 6) = 10 mm.
    const [k] = f.run('profile.addDim', {
      profileId: id,
      a: { ring: 0, index: 3 },
      b: { ring: 0, index: 2 },
      dir: 'x',
    });
    expect(k).toBe('k1');
    f.run('profile.setDimValue', { profileId: id, dimId: 'k1', value: 15 });
    expect(contourBox(contour(id as string)).x1).toBe(75);
    expect(err('profile.setDimValue', { profileId: id, dimId: 'width', value: 3 })).toMatch(/převrátil/);
    expect(prof(id as string).dims?.length).toBe(1);
  });

  it(`${P} 3.2: první tvar je obrys, tvar uvnitř otvor, tvar přes obrys se odmítne; jeden tvar = jeden krok Zpět`, () => {
    const { f, contour, err } = lib();
    const [id] = f.run('profile.create', { name: 'Lišta' });
    expect(contour(id as string).points).toEqual([]);
    f.run('profile.addRing', { profileId: id, ring: box(0, 0, 60, 30) });
    f.run('profile.addRing', { profileId: id, ring: box(10, 10, 20, 20) });
    expect(contour(id as string).holes?.length).toBe(1);
    expect(err('profile.addRing', { profileId: id, ring: box(50, 10, 80, 20) })).toMatch(/protíná/);
    f.editor.undo();
    expect(contour(id as string).holes).toBeUndefined();
    f.run('profile.removeRing', { profileId: id, ring: 0 });
    expect(contour(id as string).points).toEqual([]);
  });

  it(`${P} 3.2: parametrický profil se nejdřív převede na kreslený (stejný tvar), pak jde měnit obrys`, () => {
    const { f, prof, err } = lib();
    const [id] = f.run('profile.create', { form: 'rhs', dims: { b: 40, h: 20, t: 2 } });
    expect(err('profile.addRing', { profileId: id, ring: box(0, 0, 1, 1) })).toMatch(/parametrický/);
    f.run('profile.update', { profileId: id, dims: { b: 50 } });
    expect(profileSize(prof(id as string)).width).toBe(50);
    f.run('profile.toDrawn', { profileId: id });
    const c = prof(id as string).shape as { kind: 'drawn'; contour: Contour };
    expect(c.kind).toBe('drawn');
    expect(c.contour.holes?.length).toBe(1);
  });

  it(`${P} 8: dotaz profile.list – knihovna, šablony, obrys a kóty s hodnotou`, () => {
    const { f } = lib();
    const [id] = f.run('profile.create', { template: 'vlys-70x20' });
    f.run('profile.addDim', { profileId: id, a: { ring: 0, index: 0 }, b: { ring: 0, index: 7 }, dir: 'y' });
    const q = f.editor.query('profile.list', { profileId: id });
    const d = q.ok
      ? (q.data as { profiles: unknown[]; templates: unknown[]; profile: { dims: unknown[] } })
      : null;
    expect(d?.profiles).toHaveLength(1);
    expect(d?.templates.length).toBeGreaterThanOrEqual(7);
    expect(d?.profile.dims).toEqual([expect.objectContaining({ id: 'k1', value: 20 })]);
  });
});
