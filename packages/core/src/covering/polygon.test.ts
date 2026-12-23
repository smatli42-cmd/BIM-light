import pc, { type MultiPolygon } from 'polygon-clipping';
import { describe, expect, it } from 'vitest';
import { difference, polygonsArea, rect, unionRings } from './polygon.ts';

describe('revize 2026-12-24 RD-40: rozdíl ploch s hranou skoro ve stejné přímce', () => {
  it('RD-40: díl střechy bez dvou pruhů podél šikmé hrany se spočítá (kopie podkroví na jiné podlaží)', () => {
    const p = (x: number, y: number) => ({ x, y });
    const roof = [p(-965, -965), p(4500, 4500), p(-965, 9965)];
    const strips = [1105.96, 1042.9].map((d) => [p(-965, 9965), p(-965, -965), p(d, d), p(d, 9000 - d)]);
    const rest = difference([{ outer: roof, holes: [] }], strips);
    expect(polygonsArea(rest) / 1e6).toBeCloseTo(11.52, 2);
  });
});

describe('revize 47-1: sjednocení mnoha obrysů neshodí kresbu', () => {
  it('revize 47-1: překrývající se obrysy dají jednu plochu', () => {
    const shapes = unionRings([rect(0, 0, 100, 100), rect(50, 0, 150, 100)]);
    expect(shapes).toHaveLength(1);
    expect(polygonsArea(shapes)).toBeCloseTo(15000, 6);
  });

  it('revize 47-1: obrys bez plochy (těleso viděné z boku) se vynechá, i když je první', () => {
    const sliver = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 50, y: 0.000001 },
    ];
    const shapes = unionRings([sliver, rect(0, 0, 100, 100), sliver]);
    expect(shapes).toHaveLength(1);
    expect(polygonsArea(shapes)).toBeCloseTo(10000, 6);
    expect(unionRings([sliver])).toEqual([]);
  });

  it('revize 47-1: když sjednocení všeho selže, skládá se po jednom a nepřidatelný obrys zůstane zvlášť', () => {
    const bad = rect(500, 500, 600, 600);
    const isBad = (m: MultiPolygon) =>
      m.some((p) => p[0]?.[0]?.[0] === 500 && p.length === 1 && m.length === 1);
    // Náhrada knihovny: selže, kdykoli je mezi přidávanými obrysy „vadný“ – jako knihovna na skoro shodných hranách.
    const op = (a: MultiPolygon, ...b: MultiPolygon[]) => {
      if (b.some(isBad)) throw new Error('Unable to find segment in SweepLine tree');
      return pc.union(a, ...b);
    };
    const shapes = unionRings([rect(0, 0, 100, 100), bad, rect(50, 0, 150, 100)], op);
    expect(shapes).toHaveLength(2);
    expect(polygonsArea(shapes)).toBeCloseTo(15000 + 10000, 6);
  });
});
