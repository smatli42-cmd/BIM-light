// Spára mezi zdmi stejného typu v jedné přímce se v pohledu nekreslí (fronta-nalezu-2 DP-16).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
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

/** Dvě zdi nad sebou (3 000 + 3 000): vodorovné čáry v pohledu od jihu ve výšce `y` jako rozsahy u od kraje zdi. */
function stacked(opt: { upper?: string; shift?: number; to?: number; sill?: number } = {}) {
  const f = fixture();
  const wall = (y: number, to: number, base: number, type: string) =>
    f.line(vec(0, y), vec(to, y), {
      typeId: f.type(type),
      height: { baseStoreyId: f.storeyId, baseOffset: base, top: { kind: 'height', value: 3000 } },
    });
  wall(0, 6000, 0, 'Zdivo 300');
  const top = wall(opt.shift ?? 0, opt.to ?? 6000, 3000, opt.upper ?? 'Zdivo 300');
  if (opt.sill !== undefined)
    f.run('opening.create', {
      wallId: top,
      offset: 2000,
      width: 1000,
      height: 1500,
      sill: opt.sill,
    });
  const lines = view(f, 'Jižní').flatMap((p) => (p.kind === 'line' ? [p] : []));
  const x0 = Math.min(...lines.flatMap((p) => p.points.map((q) => q.x)));
  return lines
    .flatMap((p) => {
      const pts = p.closed ? [...p.points, p.points[0]!] : p.points;
      return pts.slice(1).map((q, i) => [pts[i]!, q] as const);
    })
    .filter(([a, b]) => Math.abs(a.y - 3000) < 2 && Math.abs(b.y - 3000) < 2)
    .map(([a, b]) => [a.x - x0, b.x - x0].map(Math.round).sort((m, n) => m - n));
}

describe('zkušební stavby 1-10 (stěny / DP-16): zdi stejného typu nad sebou jsou na fasádě jedna plocha', () => {
  it('stejný typ v jedné rovině: v úrovni podlaží žádná čára', () => {
    expect(stacked()).toEqual([]);
  });

  it('nároží domu: ani boční zdi nad sebou nenechají čárku v úrovni podlahy (ukázka podlazi)', () => {
    const m = buildSample(findSample('podlazi')!, sequentialIds());
    for (const s of Object.values(m.sections).filter((x) => ['Jižní', 'Východní'].includes(x.name))) {
      const lines = drawSection(m, s.id).primitives.flatMap((p) =>
        p.source.role === 'pohledová hrana' && p.kind === 'line' ? [p.points] : [],
      );
      expect(lines.length).toBeGreaterThan(0);
      const flat = lines.filter(([a, b]) =>
        [0, 3000].some((z) => [a, b].every((q) => Math.abs(q!.y - z) < 2)),
      );
      expect([s.name, flat]).toEqual([s.name, []]);
    }
  });

  it('horní zeď kratší: čára zůstane jen nad volnou částí spodní zdi', () => {
    const edges = stacked({ to: 4000 });
    expect(edges.length).toBeGreaterThan(0);
    expect(edges.every(([a, b]) => a! >= 3999 && b! <= 6001)).toBe(true);
  });

  it('zdi za sebou z boku: společná koruna i pata zůstanou', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(3000, 0));
    f.line(vec(3000, 0), vec(7000, 0));
    const level = view(f, 'Západní').filter(
      (p) => p.kind === 'line' && p.points.every((q) => Math.abs(q.y - p.points[0]!.y) < 1),
    );
    expect(level.length).toBeGreaterThanOrEqual(2);
  });

  it('zkušební stavby 10: pod zmizelou čárou neprosvitne příčka ani deska uvnitř domu, deska před fasádou zůstane', () => {
    const flat = (inside: boolean, balcony: boolean) => {
      const f = fixture();
      const wall = (a: [number, number], b: [number, number], base: number, type: string) =>
        f.line(vec(...a), vec(...b), {
          typeId: f.type(type),
          height: { baseStoreyId: f.storeyId, baseOffset: base, top: { kind: 'height', value: 3000 } },
        });
      for (const base of [0, 3000]) wall([0, 0], [6000, 0], base, 'Zdivo 300');
      if (inside) {
        wall([1000, 2000], [3000, 2000], 0, 'Příčka 125');
        wall([4000, 2000], [5000, 2000], 3000, 'Příčka 125');
      }
      const slab = (y0: number, y1: number) =>
        f.run('slab.create', {
          storeyId: f.storeyId,
          typeId: Object.keys(f.model.slabTypes)[0],
          outline: [vec(1000, y0), vec(5000, y0), vec(5000, y1), vec(1000, y1)],
          topOffset: 3000,
        });
      if (inside) slab(1000, 4000);
      if (balcony) slab(-1500, -300);
      return view(f, 'Jižní').filter(
        (p) => p.kind === 'line' && p.points.length === 2 && p.points.every((q) => Math.abs(q.y - 3000) < 2),
      );
    };
    expect(flat(true, false)).toEqual([]);
    expect(flat(true, true).length).toBeGreaterThan(0);
  });

  it('jiná skladba nebo ustoupená zeď: čára zůstane', () => {
    expect(stacked({ upper: 'Obvodová zateplená 465' }).length).toBeGreaterThan(0);
    expect(stacked({ shift: 100 }).length).toBeGreaterThan(0);
  });

  it('otvor od paty horní zdi (parapet se měří od podlaží): spodní hrana otvoru zůstane', () => {
    expect(stacked({ sill: 3000 }).some(([a, b]) => a! <= 2001 && b! >= 2999)).toBe(true);
  });
});
