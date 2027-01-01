// Dutý bedněný okap v typu střechy u nároží a úžlabí (docs/navrh-podkrovi-detaily.md 3): dutina je bez krokví i
// v rozích, čelo se v nich potká na pokos a podhled je souvislý.
import { describe, expect, it } from 'vitest';
import type { Beam } from '../beam/types.ts';
import { vec } from '../geometry/index.ts';
import { roofEdgeSolids } from '../roof-edge/profiles.ts';
import type { Roof } from '../roof/types.ts';
import { fixture } from '../testing/fixture.ts';
import { roofSoffits } from './soffit.ts';

const P = 'navrh-podkrovi-detaily 3 / nároží a úžlabí';
const TYPE = 'roof-type-tiles-240';

/** Dům do L: valba, úžlabí v (6000, 6000), přesah 500, okap dutý s čelem 350. */
function house(placement: 'hollow' | 'horizontal') {
  const f = fixture();
  const eave = { thickness: 20, placement, ...(placement === 'hollow' && { height: 350 }) };
  f.run('roofType.setOverhang', { typeId: TYPE, eave, gable: { thickness: 20 } });
  const s = { kind: 'slope', slope: 35, overhang: 500 };
  const [id] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: TYPE, refOffset: 2500, edges: [s, s, s, s, s, s] },
    outline: [vec(0, 0), vec(12000, 0), vec(12000, 6000), vec(6000, 6000), vec(6000, 12000), vec(0, 12000)],
  });
  f.run('roofFrame.create', { roofId: id });
  const beams = Object.values(f.model.elements).filter((e): e is Beam => e.category === 'beam');
  return { f, roof: f.model.elements[id!] as Roof, beams };
}

/** Rohy průřezu krokve na obou koncích (půdorys). */
function corners(f: ReturnType<typeof fixture>, b: Beam) {
  const half = f.model.beamTypes[b.typeId]!.width / 2;
  const l = Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y);
  const m = { x: (-(b.end.y - b.start.y) / l) * half, y: ((b.end.x - b.start.x) / l) * half };
  return [b.start, b.end].flatMap((p) => [-1, 1].map((k) => ({ x: p.x + k * m.x, y: p.y + k * m.y })));
}

const within = ({ x, y }: { x: number; y: number }) =>
  x > -1 && y > -1 && ((x < 12001 && y < 6001) || (x < 6001 && y < 12001));

describe(P, () => {
  it(`${P}: nárožní a úžlabní krokev končí na líci fasády jako ostatní krokve`, () => {
    const { f, beams } = house('hollow');
    for (const role of ['hip', 'valley', 'rafter'] as const) {
      const own = beams.filter((b) => b.role === role);
      expect(own.length, role).toBeGreaterThan(0);
      expect(
        own.filter((b) => !corners(f, b).every(within)),
        role,
      ).toEqual([]);
    }
    // Bez dutiny nesou přesah dál.
    const plain = house('horizontal');
    const out = plain.beams.filter((b) => !corners(plain.f, b).every(within));
    expect(out.map((b) => b.role)).toEqual(expect.arrayContaining(['hip', 'valley', 'rafter']));
  });

  it(`${P}: čelo je v každém rohu na pokos a podhled vyplní celý přesah`, () => {
    const { f, roof } = house('hollow');
    const key = (p: { x: number; y: number; z: number }) => [p.x, p.y, p.z].map(Math.round).join();
    const ends = roofEdgeSolids(f.model, roof).flatMap((s) =>
      [s.bottom, s.top].map((r) => r.map(key).sort().join('|')),
    );
    expect(ends).toHaveLength(12);
    expect(new Set(ends).size).toBe(6);
    const area = roofSoffits(f.model, roof).reduce((sum, { bottom: b }) => {
      const a = b.reduce((t, p, i) => t + p.x * b[(i + 1) % b.length]!.y - b[(i + 1) % b.length]!.x * p.y, 0);
      return sum + Math.abs(a) / 2e6;
    }, 0);
    // Obrys s přesahem minus obrys fasády: obvod 48 × 0,5 + pět vnějších a jeden vnitřní roh 0,25.
    expect(area).toBeCloseTo(48 * 0.5 + 4 * 0.25, 3);
  });
});
