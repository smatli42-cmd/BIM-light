// Vynechání obrysů schovaných v jiném: plocha rozdílu se nezmění a neplatí domněnka z obdélníku.
import { describe, expect, it } from 'vitest';
import { difference, planePolygon, polygonsArea, rect } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { rng } from '../standards/fuzz.ts';
import { coversAll, withoutInner } from './inner-rings.ts';
import { boxesMeet, ringBox } from './ring-box.ts';

const P = 'RP3112-1 / vnořené obrysy';
const v = (x: number, y: number): Vec2 => ({ x, y });
/** Pěticípá hvězda: otáčí se pořád stejným směrem, konvexní ale není. */
const star = Array.from({ length: 5 }, (_, i) => {
  const a = (i * 4 * Math.PI) / 5;
  return v(1000 * Math.cos(a), 1000 * Math.sin(a));
});
const el = [v(0, 0), v(1000, 0), v(1000, 300), v(300, 300), v(300, 1000), v(0, 1000)];

describe(P, () => {
  it(`${P}: vnitřní obrys vypadne v obou obězích, ze stejných zůstane první, pořadí se nemění`, () => {
    const [big, small, side] = [rect(0, 0, 1000, 1000), rect(100, 100, 300, 300), rect(900, 0, 1500, 50)];
    expect(withoutInner([small, side, big])).toEqual([side, big]);
    expect(withoutInner([[...small].reverse(), [...big].reverse()])).toEqual([[...big].reverse()]);
    const same = rect(0, 0, 1000, 1000);
    expect(withoutInner([big, same])[0]).toBe(big);
    expect(withoutInner([big, same])).toHaveLength(1);
  });

  it(`${P}: tvar L ani hvězda nic nepohltí, i když je obdélník kolem nich větší`, () => {
    const inNotch = rect(500, 500, 600, 600);
    expect(withoutInner([el, inNotch])).toHaveLength(2);
    expect(coversAll([el], planePolygon(inNotch))).toBe(false);
    expect(withoutInner([star, rect(-10, -10, 10, 10)])).toHaveLength(2);
  });

  it(`${P}: 200 náhodných sad dá stejnou plochu rozdílu jako bez vynechání`, () => {
    const r = rng(11);
    const some = () => {
      const [x, y, w, h, k] = [r() * 1500, r() * 1500, 50 + r() * 1500, 50 + r() * 1500, r() * 200];
      return [v(x, y), v(x + w, y + k), v(x + w, y + k + h), v(x, y + h)];
    };
    const whole = planePolygon(rect(300, 300, 2000, 2000));
    for (let i = 0; i < 200; i++) {
      const rings = Array.from({ length: 6 }, some);
      const all = polygonsArea(difference(whole, rings));
      expect(polygonsArea(difference(whole, withoutInner(rings)))).toBeCloseTo(all, 2);
      if (coversAll(rings, whole)) expect(all).toBeCloseTo(0, 2);
    }
  });

  it(`${P}: obdélníky dál než milimetr se nedotýkají`, () => {
    const a = ringBox(rect(0, 0, 100, 100));
    expect(boxesMeet(a, ringBox(rect(100.5, 0, 200, 100)))).toBe(true);
    expect(boxesMeet(a, ringBox(rect(102, 0, 200, 100)))).toBe(false);
  });
});
