// Kontrola změn podkladů (navrh-situace 6.3): porovnání parcel slovy a společná hranice.
import { describe, expect, it } from 'vitest';
import type { JtskPoint, Parcel } from '../terrain/types.ts';
import { innerPoint, sharedLength } from './geometry.ts';
import { compareParcels, mergeParcels } from './update.ts';

const box = { x0: -100, y0: -100, x1: 100, y1: 100 };
const sq = (x: number, y: number, w = 10, h = 10): JtskPoint[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; // prettier-ignore
const parcel = (number: string, ...rings: JtskPoint[][]): Parcel => ({
  ...{ id: `id-${number}`, number, cadastre: 1, areaM2: null, origin: 'cuzk', rings },
});

describe('navrh-situace 6.3: změny v katastru', () => {
  const old = [parcel('1', sq(0, 0, 20)), parcel('2', sq(20, 0)), parcel('9', sq(500, 0))];

  it('beze změny, i když obrys začíná jiným bodem', () => {
    const turned = [...sq(0, 0, 20).slice(2), ...sq(0, 0, 20).slice(0, 2)];
    expect(compareParcels(old, [parcel('1', turned), parcel('2', sq(20, 0))], box)).toEqual({
      count: 0,
      text: '',
    });
  });

  it('rozdělená parcela, nová a zaniklá', () => {
    const fresh = [parcel('1', sq(0, 0)), parcel('1/2', sq(10, 0))];
    expect(compareParcels(old, fresh, box)).toEqual({ count: 3, text: '1 rozdělená, nová 1/2, 2 zanikla' });
  });

  it('sloučení: mimo výřez zůstane, v něm zmizí, id a označení drží podle čísla', () => {
    const roles = old.map((p) => (p.number === '1' ? { ...p, role: 'subject' as const } : p));
    const out = mergeParcels(roles, [{ ...parcel('1', sq(0, 0)), id: undefined! }], () => 'nové', box);
    expect(out.map((p) => [p.id, p.number, p.role])).toEqual([['id-1', '1', 'subject'], ['id-9', '9', undefined]]); // prettier-ignore
  });
});

describe('navrh-situace 6.3: parcela jen poblíž výřezu', () => {
  // Trojúhelník, jehož obdélník do výřezu zasahuje, plocha ne: služba ho pro výřez nevrátí.
  const near = parcel('5', [[90, 200], [200, 200], [200, 90]]); // prettier-ignore

  it('nezanikla a při sloučení zůstane', () => {
    expect(compareParcels([near], [], box).count).toBe(0);
    expect(mergeParcels([near], [], () => 'nové', box)).toEqual([near]);
  });
});

describe('navrh-situace 6.3: vlastní parcela', () => {
  it('katastr ji nezná, proto nezanikla a stažení ji nechá', () => {
    const own: Parcel = { ...parcel('99', sq(0, 0)), origin: 'other', role: 'subject' };
    expect(compareParcels([own], [], box).count).toBe(0);
    expect(mergeParcels([own], [], () => 'nové', box)).toEqual([own]);
  });
});

describe('navrh-situace 6.6: společná hranice', () => {
  it('soused s jiným dělením bodů, dotyk rohem není hranice', () => {
    const a = [sq(0, 0, 20)];
    expect(sharedLength(a, [sq(5, 10)])).toBeCloseTo(10);
    expect(sharedLength(a, [sq(20, 10)])).toBe(0);
    expect(sharedLength(a, [sq(40, 0)])).toBe(0);
  });

  it('6.5: číslo parcely tvaru U leží uvnitř, ne v zálivu', () => {
    const u = [[0, 0], [30, 0], [30, 30], [24, 30], [24, 6], [6, 6], [6, 30], [0, 30]].map(([x, y]) => ({ x: x!, y: y! })); // prettier-ignore
    const p = innerPoint([u])!;
    expect(p.x < 6 || p.x > 24 || p.y < 6).toBe(true);
  });
});
