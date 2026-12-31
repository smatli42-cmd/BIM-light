// Kleštiny u vikýře (návrhy 30. 12., A16).
import { describe, expect, it } from 'vitest';
import type { Beam } from '../beam/types.ts';
import { vec } from '../geometry/index.ts';
import { roofHoles } from '../roof/holes.ts';
import { checkCollars } from './collar-holes.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';
import { pointInPolygon } from '../geometry/inside.ts';

const T = 'návrhy 12-30 / A16';

/** Sedlová střecha 12 × 9 m, sklon 40°, kleštiny ve výšce 3080. */
function house() {
  const f = fixture();
  const [roofId = ''] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: Object.keys(f.model.roofTypes)[0],
    rect: { a: vec(0, 0), b: vec(12000, 9000) },
    shape: 'gable',
    slope: 40,
    refOffset: 1000,
  });
  const frame = () =>
    f.run('roofFrame.create', { roofId, collars: true, collarKind: 'pair', collarHeight: 3080 });
  const dormer = () => {
    const r = f.editor.execute('dormer.create', {
      ...{ roofId, edge: 0, along: 6000, eaveDistance: 600, width: 4000 },
      ...{ frontHeight: 1700, roofTo: 'slope', slope: 10 },
    });
    if (!r.ok) throw new Error(r.error.message);
    return r;
  };
  const collars = () =>
    Object.values(f.model.elements).filter((e): e is Beam => e.category === 'beam' && e.role === 'collar');
  /** Konec uvnitř otvoru; kleština u celé krajní krokve leží přesně na jeho hraně a zůstává. */
  const inHole = () =>
    collars().filter((b) =>
      roofHoles(f.model, roofId).some((h) => {
        const xs = h.map((q) => q.x);
        const inner = b.start.x > Math.min(...xs) + 1 && b.start.x < Math.max(...xs) - 1;
        return inner && [b.start, b.end].some((q) => pointInPolygon(q, h));
      }),
    );
  const issues = () => checkCollars(f.model);
  return { f, roofId: roofId as Id, frame, dormer, collars, inHole, issues };
}

describe(T, () => {
  it(`${T} 1: žádná kleština nekončí v otvoru vikýře, chybí vždy celý pár`, () => {
    const h = house();
    h.dormer();
    h.frame();
    expect(roofHoles(h.f.model, h.roofId)).toHaveLength(1);
    expect(h.collars().length).toBeGreaterThan(0);
    expect(h.inHole()).toEqual([]);
    const keys = h.collars().map((b) => b.generator?.key ?? '');
    for (const k of keys) expect(keys).toContain(k.replace(/.$/, (x) => (x === 'R' ? 'L' : 'R')));
    expect(h.issues()).toEqual([]);
  });

  it(`${T} 2: krov bez vikýře má kleštinu u každé krokve, kleština mimo otvor zůstane`, () => {
    const h = house();
    h.frame();
    const all = h.collars().length;
    const outside = h.collars().filter((b) => b.start.x < 3500 || b.start.x > 8500).length;
    h.dormer();
    expect(h.collars().length).toBeLessThan(all);
    expect(h.collars().filter((b) => b.start.x < 3500 || b.start.x > 8500)).toHaveLength(outside);
  });

  it(`${T} 3: zamčená kleština zůstane a kontrola na ni upozorní`, () => {
    const h = house();
    h.frame();
    const mid = h.collars().filter((b) => Math.abs(b.start.x - 6000) < 600);
    h.f.run('roofFrame.lock', { roofId: h.roofId, beamIds: mid.map((b) => b.id) });
    h.dormer();
    for (const b of mid) expect(h.f.model.elements[b.id]).toBeDefined();
    expect(h.inHole().length).toBeGreaterThan(0);
    expect(h.issues().length).toBeGreaterThan(0);
  });

  it(`${T}: spodní kleština plné vazby u sloupku pod vikýřem není nález (ukázka krov-pohled-zakryt)`, () => {
    const sample = findSample('krov-pohled-zakryt');
    if (!sample) throw new Error('ukázka chybí');
    const m = buildSample(sample, sequentialIds());
    expect(Object.values(m.elements).some((e) => e.category === 'beam' && e.role === 'collar')).toBe(true);
    expect(checkCollars(m)).toEqual([]);
  });

  it(`${T} 4: hláška řekne, kolik párů ubylo`, () => {
    const h = house();
    h.frame();
    const r = h.dormer();
    expect(r.notes?.join()).toMatch(/Krov: \d pár\S* kleštin konč\S+ v otvoru střechy/);
  });
});
