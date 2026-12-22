// Spára mezi zdmi stejného typu v jedné přímce se v pohledu nekreslí (fronta-nalezu-2 DP-16).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawSection } from './draw.ts';

const view = (f: Fixture, name: string) => {
  const id = Object.values(f.model.sections).find((s) => s.name === name)?.id ?? '';
  return drawSection(f.model, id).primitives.filter((p) => p.source.role === 'pohledová hrana');
};

/** Dvě zdi za sebou (styk v x = 3 000), výšky a typy podle zadání; svislé hrany u = 3 000 v pohledu od jihu. */
function seam(heights: [number, number], types: [string, string] = ['Zdivo 300', 'Zdivo 300']) {
  const f = fixture();
  const wall = (x0: number, x1: number, i: 0 | 1) =>
    f.line(vec(x0, 0), vec(x1, 0), {
      typeId: f.type(types[i]),
      height: { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: heights[i] } },
    });
  wall(0, 3000, 0);
  wall(3000, 7000, 1);
  const lines = view(f, 'Jižní');
  const xs = lines.flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.x) : []));
  const u = Math.min(...xs) + 3000;
  return lines
    .flatMap((p) => (p.kind === 'line' ? [p.points] : []))
    .filter((pts) => pts.every((q) => Math.abs(q.x - u) < 2))
    .map((pts) => pts.map((q) => Math.round(q.y)).sort((a, b) => a - b));
}

describe('fronta-nalezu-2 / DP-16: spára mezi napojenými zdmi v pohledu', () => {
  it('stejný typ a výška: jedna plocha bez svislé hrany', () => {
    expect(seam([3000, 3000])).toEqual([]);
  });

  it('jedna zeď vyšší: hrana zůstane jen nad nižší zdí', () => {
    const edges = seam([2000, 3000]);
    expect(edges.length).toBeGreaterThan(0);
    expect(edges.every((e) => (e[0] ?? 0) >= 1999)).toBe(true);
  });

  it('jiná skladba: hrana na styku zůstane', () => {
    expect(seam([3000, 3000], ['Zdivo 300', 'Obvodová zateplená 465']).length).toBeGreaterThan(0);
  });

  it('pohled z boku na zdi za sebou: obrys zdi zůstane celý', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(3000, 0));
    f.line(vec(3000, 0), vec(7000, 0));
    const xs = view(f, 'Západní').flatMap((p) =>
      p.kind === 'line' && p.points.every((q) => Math.abs(q.x - (p.points[0]?.x ?? 0)) < 1)
        ? [Math.round(p.points[0]?.x ?? 0)]
        : [],
    );
    expect(new Set(xs).size).toBe(2);
  });
});
