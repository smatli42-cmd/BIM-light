// Fronta VJ-1, V3-1: paměť ořezů mnohoúhelníků podle souřadnic. Výsledek musí být vždy tentýž jako z knihovny,
// změna jediného čísla znamená nový výpočet a příjemce nemůže zapamatovaný výsledek pokazit.
import fc from 'fast-check';
import pc, { type MultiPolygon } from 'polygon-clipping';
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { allWalls } from '../wall/queries.ts';
import { clearClipMemo, clipped } from './clip-memo.ts';
import { difference, planePolygon, rect } from './polygon.ts';
import { robust, type ClipOp } from './robust-clip.ts';
import { allSurfaces } from './surfaces.ts';

const P = 'fronta VJ-1, V3-1';
const box = (x: number, y: number, w: number, h: number): MultiPolygon => [
  [[...rect(x, y, x + w, y + h).map((p) => [p.x, p.y] as [number, number])]],
];

describe(`${P}: paměť ořezů`, () => {
  it(`${P}: napoprvé i z paměti totéž co knihovna (náhodné obdélníky, všechny operace)`, () => {
    const n = fc.integer({ min: 0, max: 12 }).map((k) => k * 25);
    const size = fc.integer({ min: 1, max: 12 }).map((k) => k * 25);
    const shape = fc.tuple(n, n, size, size);
    const op = fc.constantFrom<ClipOp>(pc.union, pc.intersection, pc.difference);
    fc.assert(
      fc.property(op, shape, fc.array(shape, { maxLength: 3 }), (f, a, rest) => {
        const input = [box(...a), ...rest.map((r) => box(...r))] as const;
        const [first, ...others] = input;
        const real = robust(f, first as MultiPolygon, ...others);
        expect(clipped(f, first as MultiPolygon, ...others)).toEqual(real);
        const before = workCounts();
        expect(clipped(f, first as MultiPolygon, ...others)).toEqual(real);
        expect(workSince(before).polygonClip).toBe(0);
      }),
      { numRuns: 300 },
    );
  });

  it(`${P}: jiná operace, posun o miliontinu mm i jiné dělení bodů do obrysů se počítají znovu`, () => {
    clearClipMemo();
    const [a, b] = [box(0, 0, 100, 100), box(50, 50, 100, 100)];
    const count = (run: () => unknown) => {
      const before = workCounts();
      run();
      return workSince(before).polygonClip;
    };
    expect(count(() => clipped(pc.union, a, b))).toBe(1);
    expect(count(() => clipped(pc.intersection, a, b))).toBe(1);
    expect(count(() => clipped(pc.union, b, a))).toBe(1);
    expect(count(() => clipped(pc.union, a, box(50.000001, 50, 100, 100)))).toBe(1);
    expect(count(() => clipped(pc.union, [...a, ...b]))).toBe(1);
    expect(count(() => clipped(pc.union, a, b))).toBe(0);
  });

  it(`${P}: změna vráceného obrysu paměť nepokazí; nečíslo hlásí chybu pokaždé`, () => {
    const cut = () => difference(planePolygon(rect(0, 0, 100, 100)), [rect(20, 20, 40, 40)]);
    const first = cut();
    const copy = JSON.parse(JSON.stringify(first)) as typeof first;
    (first[0]!.outer as unknown as { x: number }[])[0]!.x = 999;
    (first[0]!.holes as unknown[]).length = 0;
    expect(cut()).toEqual(copy);
    const bad = box(Number.NaN, 0, 10, 10);
    for (let i = 0; i < 2; i++) expect(() => clipped(pc.union, bad, box(0, 0, 5, 5))).toThrow();
  });

  it(`${P}: plná paměť zahodí nejdéle nepoužité, výsledky zůstanou správné`, () => {
    const ring = (k: number): MultiPolygon => [
      [
        Array.from(
          { length: 2000 },
          (_, i) => [Math.cos(i / 318.3) * k, Math.sin(i / 318.3) * k] as [number, number],
        ),
      ],
    ];
    const once = clipped(pc.union, ring(1000));
    for (let k = 1; k <= 270; k++) clipped(pc.union, ring(1000 + k));
    const before = workCounts();
    expect(clipped(pc.union, ring(1000))).toEqual(once);
    expect(workSince(before).polygonClip).toBe(1);
  });

  it(`${P}: povrchy domu po posunu stěny, Zpět a Znovu jako od začátku; většina ořezů je z paměti`, () => {
    const { editor, run, wallId } = houseEditor();
    const fresh = (m: Model) => {
      clearClipMemo();
      return allSurfaces(JSON.parse(JSON.stringify(m)) as Model);
    };
    const was = allSurfaces(editor.model);
    expect(was).toEqual(fresh(editor.model));
    const before = workCounts();
    run('selection.move', { wallIds: [wallId], vector: { x: 35, y: 20 } });
    const now = allSurfaces(editor.model);
    const again = workSince(before).polygonClip;
    expect(now).not.toEqual(was);
    const start = workCounts();
    expect(now).toEqual(fresh(editor.model));
    expect(allWalls(editor.model).length).toBeGreaterThan(10);
    expect(again).toBeLessThan(workSince(start).polygonClip);
    editor.undo();
    expect(allSurfaces(editor.model)).toEqual(was);
    editor.redo();
    expect(allSurfaces(editor.model)).toEqual(now);
  });
});
