// Krajní případy úprav 2D kresby (ED1, docs/STAV-editor-2d.md, Rozhodl Code 2–10).
import { describe, expect, it } from 'vitest';
import type { DraftShape } from '../types.ts';
import { shapeLength } from '../path.ts';
import { breakShape } from './break.ts';
import { chamferPair, filletPair } from './fillet.ts';
import { explodeShape, joinShapes } from './join.ts';
import { draftCornerPoint } from './live.ts';
import { offsetShape } from './offset.ts';
import { stretchShape } from './reshape.ts';

const line = (ax: number, ay: number, bx: number, by: number): DraftShape => ({
  kind: 'line',
  a: { x: ax, y: ay },
  b: { x: bx, y: by },
});

describe('úpravy 2D kresby (ED1)', () => {
  it('STAV-editor-2d / Rozhodl Code 6: uzavřená křivka se jedním bodem otevře (jedna položka)', () => {
    const sq: DraftShape = {
      kind: 'polyline',
      path: {
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
          { x: 100, y: 100 },
          { x: 0, y: 100 },
        ],
        bulges: [0, 0, 0, 0],
        closed: true,
      },
    };
    const out = breakShape(sq, { x: 50, y: 0 });
    expect(out).toHaveLength(1);
    const s = out[0] as Extract<DraftShape, { kind: 'polyline' }>;
    expect(s.path.closed).toBe(false);
    expect(s.path.points[0]).toEqual({ x: 50, y: 0 });
    expect(shapeLength(s)).toBeCloseTo(400, 6);
    // Dvěma body vyřízne kus 50 → 100, 0 → 100, 50 (zbytek 300).
    expect(shapeLength(breakShape(sq, { x: 50, y: 0 }, { x: 100, y: 50 })[0] as DraftShape)).toBeCloseTo(
      300,
      6,
    );
  });

  it('STAV-editor-2d / Rozhodl Code 7: souosé navazující úsečky se spojí do jedné čáry', () => {
    const g = joinShapes([line(0, 0, 100, 0), line(200, 0, 100, 0)]);
    expect(g).toHaveLength(1);
    expect(g[0]?.shape).toEqual(line(0, 0, 200, 0));
    expect(joinShapes([line(0, 0, 100, 0), line(300, 0, 400, 0)])).toEqual([]);
  });

  it('STAV-editor-2d / Rozhodl Code 8: šrafa se rozloží na obrys a ostrůvky', () => {
    const ring = (s: number) => ({
      points: [
        { x: 0, y: 0 },
        { x: s, y: 0 },
        { x: s, y: s },
      ],
      bulges: [0, 0, 0],
      closed: true,
    });
    const hatch: DraftShape = {
      kind: 'hatch',
      boundary: ring(100),
      holes: [ring(10)],
      hatchId: null,
      hatchPen: 1,
      fillColor: null,
      outline: true,
    };
    expect(explodeShape(hatch)?.map((s) => s.kind)).toEqual(['polyline', 'polyline']);
    expect(explodeShape(line(0, 0, 1, 0))).toBeNull();
  });

  it('navrh-editor-2d-2 4.2: Rozložit křivku s bodem zadaným dvakrát nedá čáru nulové délky', () => {
    const points = [0, 100, 100].map((x) => ({ x, y: 0 }));
    const twice: DraftShape = { kind: 'polyline', path: { points, bulges: [0, 0], closed: false } };
    expect(explodeShape(twice)).toEqual([line(0, 0, 100, 0)]);
  });

  it('navrh-editor-2d-2 / 4.2: Zaoblit čáru a oblouk – oblouk se zkrátí k bodu dotyku', () => {
    const arc: DraftShape = { kind: 'arc', center: { x: 0, y: 0 }, radius: 100, start: 0, end: Math.PI };
    const r = filletPair(
      { shape: line(-200, 50, 200, 50), at: { x: 150, y: 50 } },
      { shape: arc, at: { x: 100, y: 1 } },
      10,
    );
    expect(r.added?.kind).toBe('arc');
    const a = r.b as Extract<DraftShape, { kind: 'arc' }>;
    // Oblouk ponechán od začátku (vpravo dole) k bodu dotyku.
    expect(a.start).toBe(0);
    expect(a.end).toBeGreaterThan(0.3);
    expect(a.end).toBeLessThan(Math.PI / 2);
  });

  it('STAV-editor-2d / Rozhodl Code 5: oblouk menší než odsazení dovnitř se odmítne', () => {
    const k: DraftShape = { kind: 'circle', center: { x: 0, y: 0 }, radius: 10 };
    expect(() => offsetShape(k, 20, { x: 1, y: 0 })).toThrow(/odsaď ven/);
    expect(offsetShape(k, 20, { x: 50, y: 0 })).toMatchObject({ radius: 30 });
  });

  it('navrh-editor-2d-2 4.2: odsadit křivku s bodem zadaným dvakrát za sebou', () => {
    const p = (...xy: [number, number][]) => ({
      kind: 'polyline' as const,
      path: { points: xy.map(([x, y]) => ({ x, y })), bulges: xy.slice(1).map(() => 0), closed: false },
    });
    const twice = p([0, 0], [100, 0], [100, 0], [100, 100]);
    expect(offsetShape(twice, 10, { x: 50, y: 50 })).toEqual(
      offsetShape(p([0, 0], [100, 0], [100, 100]), 10, { x: 50, y: 50 }),
    );
    expect(() => offsetShape(p([5, 5], [5, 5]), 10, { x: 50, y: 50 })).toThrow(
      /všechny body na jednom místě/,
    );
  });

  it('STAV-editor-2d / Rozhodl Code 10: Protáhnout posune jen body v okně, mimo okno nic', () => {
    const box = { a: { x: 90, y: -10 }, b: { x: 110, y: 10 } };
    expect(stretchShape(line(0, 0, 100, 0), box, { x: 50, y: 0 })).toEqual(line(0, 0, 150, 0));
    expect(stretchShape(line(0, 0, 50, 0), box, { x: 50, y: 0 })).toBeNull();
  });
});

describe('pokyn uživatele 2026-12-15 / živý náhled úprav: roh dvou položek', () => {
  it('roh dvou čar v pravém úhlu je průsečík jejich nosných čar, rovnoběžky roh nemají', () => {
    const a = { kind: 'line' as const, a: { x: 0, y: 0 }, b: { x: 900, y: 0 } };
    const b = { kind: 'line' as const, a: { x: 1000, y: 100 }, b: { x: 1000, y: 800 } };
    expect(draftCornerPoint(a, { x: 500, y: 0 }, b, { x: 1000, y: 500 })).toEqual({ x: 1000, y: 0 });
    const c = { kind: 'line' as const, a: { x: 0, y: 40 }, b: { x: 900, y: 40 } };
    expect(draftCornerPoint(a, { x: 500, y: 0 }, c, { x: 500, y: 40 })).toBeNull();
  });
});

describe('připomínka uživatele 2026-12-15 / Zaoblit: klik blízko rohu', () => {
  const a = { kind: 'line' as const, a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } };
  const b = { kind: 'line' as const, a: { x: 1000, y: 0 }, b: { x: 1000, y: 1000 } };
  it('klik mezi bodem dotyku a rohem: čáry zůstanou od dotyku dál od rohu (ne kousek u rohu)', () => {
    const r = filletPair({ shape: a, at: { x: 950, y: 0 } }, { shape: b, at: { x: 1000, y: 50 } }, 200);
    expect(r.a).toEqual({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 800, y: 0 } });
    expect(r.b).toMatchObject({ kind: 'line', a: { x: 1000, y: 200 }, b: { x: 1000, y: 1000 } });
  });
  it('Zkosit stejně: klik u rohu zkrátí čáry k bodům zkosení', () => {
    const r = chamferPair({ shape: a, at: { x: 990, y: 0 } }, { shape: b, at: { x: 1000, y: 10 } }, 100, 100);
    expect(r.a).toEqual({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 900, y: 0 } });
  });

  it('STAV-editor-2d / Rozhodl Code 7: Spojit překryté úsečky se společným koncem neubere z kresby (revize 2026-12-24 RV-5)', () => {
    const [g] = joinShapes([line(0, 0, 10, 0), line(5, 0, 10, 0)]);
    const s = g?.shape;
    const pts = s?.kind === 'line' ? [s.a, s.b] : s?.kind === 'polyline' ? s.path.points : [];
    expect(Math.min(...pts.map((p) => p.x))).toBe(0);
    expect(Math.max(...pts.map((p) => p.x))).toBe(10);
  });
});
