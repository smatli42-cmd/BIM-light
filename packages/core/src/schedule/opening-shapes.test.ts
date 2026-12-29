// Revize 40-2: otvor s obloukem, kruhový nebo vlastního tvaru ubere stěně svůj skutečný tvar, ne obdélník.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { elementFaces, faceArea } from '../surface-pattern/faces.ts';
import { fixture, room } from '../testing/fixture.ts';
import { wallQuantities } from './quantities.ts';

/** Stěna 6 × 3 m, zdivo 300, s oknem 1200 × 1500 daného tvaru. */
function wallWith(shape: Record<string, unknown>) {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0));
  const [typeId = ''] = f.run('windowType.create', { template: 'okno-pevne' });
  f.run('windowType.update', { typeId, width: 1200, height: 1500, shape });
  f.run('window.place', { wallId: w, typeId, offset: 1000, sill: 900 });
  const face = elementFaces(f.model, f.wall(w)).find((x) => x.key === 'ref')!;
  return { f, w, q: wallQuantities(f.model, f.wall(w), 0), face: faceArea(face) };
}

describe('revize 40-2: výměry stěny s otvorem jiného tvaru než obdélník', () => {
  it.each([
    ['rect', { kind: 'rect' }, 1.8],
    // Půlkruh r 600 nad obdélníkem 1200 × 900.
    ['arch', { kind: 'arch' }, 1.08 + (Math.PI * 0.36) / 2],
    ['round', { kind: 'round' }, (Math.PI * 1.2 * 1.5) / 4],
    ['slope', { kind: 'slope', rise: 500, high: 'left' }, 1.8 - 0.3],
  ])('revize 40-2: %s – plocha i objem odečtou skutečnou plochu otvoru', (_k, shape, hole) => {
    const { q, face } = wallWith(shape);
    const gross = q.grossArea;
    expect(q.openingArea).toBeCloseTo(hole, 1);
    expect(Math.abs(q.openingArea - hole)).toBeLessThan(0.01);
    expect(q.volume).toBeCloseTo((gross - q.openingArea) * 0.3, 3);
    expect(face).toBeCloseTo(gross - q.openingArea, 3);
  });
});

describe('revize 29. 12. 2026: výměry obloukové stěny a niky (doplněno podle schválných chyb)', () => {
  // Půlkruh, referenční čára na poloměru 4 m, zdivo 300, výška 3 m.
  const arcWall = () => {
    const f = fixture();
    const path = { kind: 'arc', start: vec(4000, 0), end: vec(-4000, 0), bulge: 1 };
    const [w = ''] = f.run('wall.create', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), path });
    return { f, w, q: () => wallQuantities(f.model, f.wall(w), 0) };
  };

  it('prvky stavby 1: oblouk – délka v ose, objem mezikruží; okno ubere výseč, ne obdélník', () => {
    const { f, w, q } = arcWall();
    const plain = q();
    const mid = (plain.length * 1000) / Math.PI;
    // Osa je o půl tloušťky blíž nebo dál od středu než referenční čára.
    expect(Math.abs(mid - 4000)).toBeCloseTo(150, 0);
    expect(plain.volume).toBeCloseTo((Math.PI * mid * 300 * 3000) / 1e9, 2);
    f.run('opening.create', { wallId: w, offset: 3000, width: 1000, height: 1500, sill: 900 });
    const area = (1.5 * mid) / 4000;
    expect(q().openingArea).toBeCloseTo(area, 3);
    expect(plain.volume - q().volume).toBeCloseTo(area * 0.3, 3);
  });

  it('prvky stavby 3: nika ubere objem do své hloubky z obou stran stěny, plochu boku ne', () => {
    for (const side of ['ref', 'opp']) {
      const f = fixture();
      const w = f.line(vec(0, 0), vec(6000, 0));
      const plain = wallQuantities(f.model, f.wall(w), 0);
      const niche = { offset: 1000, width: 800, height: 1000, sill: 500, kind: 'niche', depth: 100, side };
      f.run('opening.create', { wallId: w, ...niche });
      const q = wallQuantities(f.model, f.wall(w), 0);
      expect(plain.volume - q.volume, side).toBeCloseTo(0.08, 6);
      expect(q.netArea, side).toBeCloseTo(plain.netArea, 6);
    }
  });
});

describe('fronta PS-3: plocha líce stěny pod střechou', () => {
  it('fronta PS-3: štít nemá plochu obdélníku do hřebene, ale skutečný tvar', () => {
    const f = fixture();
    const [left] = room(f, 10000, 6000);
    f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: vec(-300, -300), b: vec(10300, 6300) },
      shape: 'gable',
      slope: 40,
      refOffset: 3000,
    });
    f.run('wall.attachRoof', { wallIds: [left] });
    const faces = elementFaces(f.model, f.wall(left)).filter((x) => x.key === 'ref' || x.key === 'opp');
    expect(faces).toHaveLength(2);
    for (const face of faces) {
      const pts = face.region.flatMap((r) => r.outer);
      const length = (Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x))) / 1000;
      const peak = Math.max(...pts.map((p) => p.y)) / 1000;
      // Obdélník do hřebene bez dvou trojúhelníků nad šikmou střechou 40°.
      const gable = length * peak - (length / 2) ** 2 * Math.tan((40 * Math.PI) / 180);
      expect(Math.abs(faceArea(face) - gable)).toBeLessThan(0.05);
    }
  });
});
