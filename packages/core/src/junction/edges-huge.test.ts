// Hledání bodů na hraně obrovského prvku (RD-48): tloušťka stěny omylem v kilometrech nesmí zaseknout program.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { subEdges } from './edges.ts';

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
