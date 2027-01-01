// Hledání bodů na hraně obrovského prvku (RD-48): tloušťka stěny omylem v kilometrech nesmí zaseknout program.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { stitched } from '../covering/stitch.ts';
import { CUT_WELD, subEdges } from './edges.ts';

it('revize 2026-12-24 / RD-48: hrana dlouhá stovky kilometrů se rozdělí v bodech na ní a spočítá se hned', () => {
  const big = [vec(0, 0), vec(4e8, 0), vec(4e8, 4e8), vec(0, 4e8)];
  // Rovnoramenný trojúhelník, jehož roh leží uprostřed úhlopříčky čtverce.
  const half = [vec(0, 0), vec(4e8, 4e8), vec(0, 4e8)];
  const corner = [vec(2e8, 2e8), vec(3e8, 1e8), vec(3e8, 2e8)];
  const set = subEdges([big, half, corner]);
  // Úhlopříčka 0 → 4e8 je rozdělená rohem malého trojúhelníku.
  expect(set.edges.filter((e) => e.owner === 1)).toHaveLength(4);
  expect(set.edges.filter((e) => e.owner === 0)).toHaveLength(4);
}, 5000);

/** Základ rovnoramenného trojúhelníku o délce `length` natočený o `deg`; na něm leží vrcholy malých trojúhelníků. */
it.each([0, 7, 45, 83, 90, 135, 200])(
  'fronta rychlost: dlouhá hrana pod úhlem %i° prohledá jen pole podél sebe a najde všechny body na sobě',
  (deg) => {
    const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
    const at = (x: number, y: number) => vec(130 + x * c - y * s, -470 + x * s + y * c);
    const length = 40_000;
    const big = [at(0, 0), at(length, 0), at(length / 2, 3000)];
    const small = Array.from({ length: 39 }, (_, i) => {
      const x = (i + 1) * 1000;
      return [at(x, 0), at(x - 100, -200), at(x + 100, -200)];
    });
    const before = workCounts();
    const set = subEdges([big, ...small]);
    expect(set.edges.filter((e) => e.owner === 0)).toHaveLength(3 + small.length);
    // 40 m = 80 polí po 500 mm. Obdélník kolem šikmé hrany jich má 6400, u celého trojúhelníku přes 9000.
    expect(workSince(before).edgeCells).toBeLessThan(2000);
  },
);

it('fronta rychlost: svaření obrysů prohledá jen pole u hran a šikmou hranu rozdělí ve vrcholu těsně vedle ní', () => {
  const a = vec(0, 0);
  const b = vec(30_000, 40_000);
  // Vrchol půl tisíciny mm vedle hrany a–b uprostřed.
  const beside = vec(15_000 + 0.0004, 20_000 - 0.0003);
  const before = workCounts();
  const [big] = stitched([
    [a, b, vec(-5000, 40_000)],
    [beside, vec(20_000, 15_000), vec(22_000, 18_000)],
  ]);
  expect(big).toContainEqual(beside);
  expect(big).toHaveLength(4);
  expect(workSince(before).edgeCells).toBeLessThan(2000);
});

it('zkouska-vydani-6 / 4: hranice vrstev se v řezu svaří i přes zaokrouhlení tělesa o 0,002 mm', () => {
  // Skutečné míry z řezu valbovou střechou: horní vrstva má roh o 0,0021 mm výš než spodní.
  const low = [vec(1050, 3000), vec(5003.176, 3000), vec(5003.176, 3464.9793), vec(1050, 3257.8)];
  const high = [vec(1050, 3257.80213), vec(5003.176, 3464.9793), vec(5003.176, 3600), vec(1050, 3600)];
  const shared = (weld?: number) => {
    const set = subEdges([low, high], weld);
    const keys = set.edges.map((e) => [e.ia, e.ib].sort((a, b) => a - b).join());
    return keys.length - new Set(keys).size;
  };
  expect([shared(), shared(CUT_WELD)]).toEqual([0, 1]);
});
