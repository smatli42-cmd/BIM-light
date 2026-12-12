// Nábytek N1b – skříň pod šikminou (navrh-nabytek-na-miru 4, N1: ořez skříně a dílců rovinou střechy, vzor
// 3b): ve scéně nabytek skříň A12 u okapové stěny (nadezdívka 1200) má horní dílce seříznuté, skříň A14
// u štítu ne; seznam dílců seříznuté dílce označí.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import { cabinetParts } from './parts.ts';
import { cabinetSolids } from './solids.ts';
import { cabinetFrame } from './frame.ts';

const N = 'navrh-nabytek N1b / šikmina';
const scene = () => buildSample(findSample('nabytek')!, sequentialIds());
const byMark = (m: ReturnType<typeof scene>, mark: string) =>
  Object.values(m.cabinets).find((c) => c.mark === mark)!;

describe(N, () => {
  it(`${N} 1: skříň u okapové stěny má seříznuté dílce, vršek tělesa pod střechou je nižší než skříň`, () => {
    const m = scene();
    const c = byMark(m, 'A12');
    const solids = cabinetSolids(m, c);
    expect(solids.some((s) => s.clipped)).toBe(true);
    const top = Math.max(...solids.flatMap((s) => s.faces.flat().map((p) => p.z)));
    expect(top).toBeLessThan(cabinetFrame(m, c).z0 + 2200);
  });

  it(`${N} 2: skříň u štítu pod hřebenem zůstane celá; seznam dílců označí jen seříznuté dílce`, () => {
    const m = scene();
    expect(cabinetSolids(m, byMark(m, 'A14')).some((s) => s.clipped)).toBe(false);
    const rows = cabinetParts(m, byMark(m, 'A12'));
    expect(rows.some((r) => r.clipped)).toBe(true);
    expect(rows.some((r) => !r.clipped)).toBe(true);
    const boards = rows.filter((r) => r.role !== 'cover');
    expect(boards.reduce((n, r) => n + r.count, 0)).toBe(byMark(m, 'A12').boards.length);
  });
});
