// Meze krovu a vikýře (revize 12-29): výchozí výšky na vyšším podlaží, stolice v nízké střeše, meze polí
// pro AI a nízký vikýř v líci fasády.
import { describe, expect, it } from 'vitest';
import type { Beam } from '../beam/types.ts';
import { fixture } from '../testing/fixture.ts';
import { FRAME_FIELDS, FRAME_SETTINGS_SCHEMA } from './params.ts';

/** Sedlová střecha 10 × 8 m; ref. čára 600 nad podlažím. */
function gable(slope: number, elevation = 0) {
  const f = fixture();
  const [storeyId] = f.run('storey.create', { name: 'Podkroví', elevation, height: 3000 });
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope, overhang: 500, refOffset: 600 },
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
  });
  const beams = (role: string) =>
    Object.values(f.model.elements).filter((e): e is Beam => e.category === 'beam' && e.role === role);
  const frame = (o: object) => {
    const [id = ''] = f.run('roofFrame.create', { roofId, ...o });
    return f.model.roofFrames[id]?.settings;
  };
  return { f, roofId, beams, frame };
}

describe('rozhodnutí 11 / krovy: meze krovu', () => {
  it.each([0, 3000, -2800])(
    'rozhodnutí 11 / krovy: výchozí výšky jsou nad podlažím střechy, ne od ±0 (podlaží %i)',
    (e) => {
      // Hřeben 4000 nad ref. čarou: kleštiny a vaznice v 55 %, dolní kleštiny ve 20 %.
      expect(gable(45, e).frame({})?.collarHeight).toBe(600 + 2200);
      const s = gable(45, e).frame({ preset: 'standing2' });
      expect([s?.purlinHeight, s?.lowerCollarHeight]).toEqual([600 + 2200, 600 + 800]);
    },
  );

  it.each(['standing2', 'lying2'])(
    'rozhodnutí 11 / krovy: do nízké střechy se stolice „%s“ nevejde – nevznikne sloupek pod podlahou ani obrácený',
    (preset) => {
      const c = gable(8);
      c.frame({ preset });
      expect(c.beams('rafter').length).toBeGreaterThan(0);
      for (const b of c.beams('post')) {
        expect(Math.min(b.start.z, b.end.z)).toBeGreaterThanOrEqual(0);
        expect(b.end.z - b.start.z).toBeGreaterThan(300);
      }
    },
  );

  it('základ 15: meze polí krovu platí stejně v panelu i v příkazu pro AI', () => {
    for (const f of FRAME_FIELDS) {
      const s = FRAME_SETTINGS_SCHEMA[f.key] as { minimum?: number; maximum?: number };
      expect([f.key, s.minimum, s.maximum]).toEqual([f.key, f.min, f.max]);
    }
  });
});

describe('rozhodnutí 11 / vikýře: čelo v líci fasády', () => {
  const dormer = (c: ReturnType<typeof gable>, frontHeight: number, more: object = {}) =>
    c.f.run('dormer.create', {
      ...{ roofId: c.roofId, edge: 0, along: 5000, width: 3000, front: 'facade' },
      ...{ eaveDistance: 0, frontHeight, ...more },
    });

  it('rozhodnutí 11 / vikýře: otvor přeruší i okap – sahá za přesah hlavní střechy', () => {
    const c = gable(45);
    dormer(c, 2600);
    const holes = Object.values(c.f.model.slabOpenings).flatMap((o) => o.outline.map((p) => p.y));
    expect(Math.min(...holes)).toBeLessThan(-500);
  });

  it('rozhodnutí 11 / vikýře: příliš nízké čelo program odmítne a řekne proč, o 30 cm vyšší projde', () => {
    const low = (h: number) => () => dormer(gable(45), h, { roofTo: 'slope', slope: 5 });
    expect(low(1200)).toThrow(/příliš nízký/);
    expect(low(1500)).not.toThrow();
  });
});
