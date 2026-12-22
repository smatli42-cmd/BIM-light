// Krytina v pohledu (fronta-nalezu-2 DP-18): co je pod střechou, ji nevyřízne; co z ní vyčnívá, má obrys.
import { beforeAll, describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import { drawSection } from './draw.ts';

type Line = Extract<Primitive, { kind: 'line' }>;

function lines(m: Model, view: string, role: string): Line[] {
  const s = Object.values(m.sections).find((x) => x.name.includes(view));
  if (!s) throw new Error(`Pohled ${view} chybí`);
  return drawSection(m, s.id).primitives.filter(
    (p): p is Line => p.kind === 'line' && p.source.role === role,
  );
}

const xs = (l: Line) => l.points.map((p) => p.x);
const level = (l: Line) => Math.abs((l.points[0]?.y ?? 0) - (l.points[1]?.y ?? 1)) < 1e-6;

describe('fronta-nalezu-2 / DP-18: šrafa krytiny v pohledu', () => {
  beforeAll(loadTestKernel);

  it('krokve a vaznice pod střechou řady tašek nepřeruší', () => {
    const m = buildSample(findSample('strechy-pozednice')!, sequentialIds());
    const rows = lines(m, 'Jižní', 'povrchová šrafa').filter(level);
    expect(rows.length).toBeGreaterThan(5);
    const roof = lines(m, 'Jižní', 'pohledová hrana')
      .filter((l) => m.elements[l.source.elementId ?? '']?.category === 'roof')
      .flatMap(xs);
    const width = Math.max(...roof) - Math.min(...roof);
    for (const r of rows) expect(Math.max(...xs(r)) - Math.min(...xs(r))).toBeCloseTo(width, 0);
  });

  it('čelo vikýře stojí před střechou: má obrys a krytina přes něj nejde', () => {
    const m = buildSample(findSample('vikyr')!, sequentialIds());
    const fronts = lines(m, 'Severní', 'pohledová hrana').filter(
      (l) =>
        m.elements[l.source.elementId ?? '']?.category === 'wall' &&
        Math.min(...l.points.map((p) => p.y)) > 1000,
    );
    // Obrys celého čela (2 m), ne jen otvoru okna.
    expect(Math.max(...fronts.flatMap(xs)) - Math.min(...fronts.flatMap(xs))).toBeCloseTo(2000, 0);
    const [x0, x1] = [Math.min(...fronts.flatMap(xs)) + 5, Math.max(...fronts.flatMap(xs)) - 5];
    const ys = fronts.flatMap((l) => l.points.map((p) => p.y));
    const [y0, y1] = [Math.min(...ys) + 5, Math.max(...ys) - 5];
    const over = lines(m, 'Severní', 'povrchová šrafa').filter((l) => {
      const y = l.points.reduce((s, p) => s + p.y, 0) / l.points.length;
      return y > y0 && y < y1 && Math.max(...xs(l)) > x0 && Math.min(...xs(l)) < x1;
    });
    expect(over).toEqual([]);
  });

  it('příčka, která prochází střechou ven, má vyčnívající část s horní i svislými hranami', () => {
    const m = buildSample(findSample('strecha-podlazi')!, sequentialIds());
    const roofLow = 3700;
    const out = lines(m, 'Severní', 'pohledová hrana').filter(
      (l) =>
        m.elements[l.source.elementId ?? '']?.category === 'wall' &&
        Math.min(...l.points.map((p) => p.y)) > roofLow,
    );
    expect(out.filter(level)).toHaveLength(1);
    const sides = out.filter((l) => !level(l)).map((l) => l.points.map((p) => p.y));
    expect(sides).toHaveLength(2);
    // Dole hrana končí tam, kde stěna vychází ze střechy – ne až u podlahy.
    const [a, b] = sides.map((ys) => Math.min(...ys)) as [number, number];
    expect(a).toBeCloseTo(b, 0);
  });
});
