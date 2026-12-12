import { describe, expect, it } from 'vitest';
import { area, evalLin } from './convex.ts';
import { creases, slopeArrows } from './creases.ts';
import { drainSurface, longestEdgeAngle } from './surface.ts';
import type { SlabDrainage } from './types.ts';

const N = 'navrh-plocha-strecha P1';
const rect = (w: number, h: number) => [
  { x: 0, y: 0 },
  { x: w, y: 0 },
  { x: w, y: h },
  { x: 0, y: h },
];
const R = rect(12000, 8000);
const D2: SlabDrainage = { mode: 'drains', slope: 2 };
const len = (c: { a: { x: number; y: number }; b: { x: number; y: number } }) =>
  Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);

describe(`${N}: tvar spádové vrstvy`, () => {
  it(`${N} 2.3: jedna vpusť – obrácený jehlan, přírůstek = spád × čtvercová vzdálenost`, () => {
    const s = drainSurface(R, [{ x: 6000, y: 4000 }], D2);
    expect(s.extraAt({ x: 6000, y: 4000 })).toBeCloseTo(0);
    expect(s.extraAt({ x: 9000, y: 4000 })).toBeCloseTo(60);
    expect(s.extraAt({ x: 9000, y: 5000 })).toBeCloseTo(60);
    expect(s.extraAt({ x: 0, y: 0 })).toBeCloseTo(120);
    // Plochy pokrývají celý obrys a v každé platí přírůstek z její roviny.
    expect(s.faces.reduce((a, f) => a + Math.abs(area(f.poly)), 0)).toBeCloseTo(12000 * 8000, -2);
    for (const f of s.faces) for (const p of f.poly) expect(evalLin(f.lin, p)).toBeCloseTo(s.extraAt(p), 3);
  });

  it(`${N} 2.3: úžlabí po obou úhlopříčkách přes vpusť, žádný hřbet; čtyři šipky „2 %“ dolů k vpusti`, () => {
    const s = drainSurface(R, [{ x: 6000, y: 4000 }], D2);
    const cs = creases(s, R);
    expect(cs.every((c) => c.kind === 'valley')).toBe(true);
    // Protilehlá úžlabí leží na jedné přímce → dvě úhlopříčky přes vpusť (kreslí se jednou čarou).
    expect(cs).toHaveLength(2);
    for (const c of cs) expect(len(c)).toBeCloseTo(8000 * Math.SQRT2, 0);
    const arrows = slopeArrows(s);
    expect(arrows).toHaveLength(4);
    for (const a of arrows) {
      expect(a.slope).toBeCloseTo(2);
      // Šipka míří k vpusti (dolů po spádu).
      const toDrain = { x: 6000 - a.at.x, y: 4000 - a.at.y };
      expect(a.dir.x * toDrain.x + a.dir.y * toDrain.y).toBeGreaterThan(0);
    }
  });

  it(`${N} 2.3: dvě vpusti – hřbet (rozvodí) uprostřed mezi nimi, úžlabí ke každé vpusti`, () => {
    const s = drainSurface(
      R,
      [
        { x: 3000, y: 4000 },
        { x: 9000, y: 4000 },
      ],
      D2,
    );
    expect(s.extraAt({ x: 6000, y: 4000 })).toBeCloseTo(60);
    expect(s.extraAt({ x: 3000, y: 4000 })).toBeCloseTo(0);
    const cs = creases(s, R);
    const ridges = cs.filter((c) => c.kind === 'ridge');
    expect(ridges).toHaveLength(1);
    const r = ridges[0]!;
    expect(r.a.x).toBeCloseTo(6000);
    expect(r.b.x).toBeCloseTo(6000);
    expect(len(r)).toBeCloseTo(6000);
    expect(cs.filter((c) => c.kind === 'valley').length).toBeGreaterThanOrEqual(4);
  });

  it(`${N} 2.3: pultový spád (rovina) – nejnižší u hrany ve směru stékání, jedna šipka`, () => {
    const s = drainSurface(R, [], { mode: 'plane', slope: 2, direction: 0 });
    expect(s.extraAt({ x: 12000, y: 3000 })).toBeCloseTo(0);
    expect(s.extraAt({ x: 0, y: 3000 })).toBeCloseTo(240);
    expect(creases(s, R)).toHaveLength(0);
    const arrows = slopeArrows(s);
    expect(arrows).toHaveLength(1);
    expect(arrows[0]!.dir.x).toBeCloseTo(1);
  });

  it(`${N} 7: bez spádu, nebo k vpustem bez vpusti – vrstva stálé tloušťky, bez šipek a hran`, () => {
    for (const s of [
      drainSurface(R, [], D2),
      drainSurface(R, [{ x: 1, y: 1 }], { mode: 'none', slope: 2 }),
    ]) {
      expect(s.extraAt({ x: 100, y: 7000 })).toBe(0);
      expect(slopeArrows(s)).toHaveLength(0);
      expect(creases(s, R)).toHaveLength(0);
    }
  });

  it(`${N} Rozhodl Code 3: rastr jehlanů natočený podle nejdelší hrany obrysu`, () => {
    expect(longestEdgeAngle(R)).toBeCloseTo(0);
    const rot = R.map((p) => ({ x: -p.y, y: p.x }));
    expect(Math.abs(longestEdgeAngle(rot))).toBeCloseTo(90);
    // Otočená deska dá stejné výšky v otočených bodech.
    const s = drainSurface(rot, [{ x: -4000, y: 6000 }], D2);
    expect(s.extraAt({ x: 0, y: 0 })).toBeCloseTo(120);
    expect(s.extraAt({ x: -4000, y: 9000 })).toBeCloseTo(60);
  });

  it(`${N}: obrys do L – plochy pokrývají obrys i s vnitřním rohem`, () => {
    const L = [
      { x: 0, y: 0 },
      { x: 10000, y: 0 },
      { x: 10000, y: 4000 },
      { x: 4000, y: 4000 },
      { x: 4000, y: 9000 },
      { x: 0, y: 9000 },
    ];
    const s = drainSurface(
      L,
      [
        { x: 2000, y: 2000 },
        { x: 8000, y: 2000 },
        { x: 2000, y: 7000 },
      ],
      D2,
    );
    expect(s.faces.reduce((a, f) => a + Math.abs(area(f.poly)), 0)).toBeCloseTo(
      10000 * 4000 + 4000 * 5000,
      -2,
    );
    expect(creases(s, L).filter((c) => c.kind === 'ridge').length).toBeGreaterThanOrEqual(2);
  });
});
