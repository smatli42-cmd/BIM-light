// Značka předmětu na společné ploše 2D tvarů (navrh-atyp-nabytek-2 Rozhodl Code 5, převod RK5): tvar kresby →
// tvar značky, zrcadlení soustavy a úprava vrcholu.
import { describe, expect, it } from 'vitest';
import { mirrorSymbolShape, symbolFromDraft, symbolPath, symbolWithVertex } from './symbol-draft.ts';

const P = 'navrh-atyp-nabytek-2 Rozhodl Code 5 (RK5)';

describe(P, () => {
  it(`${P}: kružnice z kresby = oblouk 0–360°, jako lomená čára dva půloblouky`, () => {
    const [s] = symbolFromDraft({ kind: 'circle', center: { x: 50, y: 50 }, radius: 10 }, 'outline');
    expect(s).toMatchObject({ kind: 'arc', r: 10, from: 0, to: 360 });
    const path = symbolPath(s!);
    expect(path.bulges).toEqual([1, 1]);
    expect(path.closed).toBe(true);
  });

  it(`${P}: zrcadlení podle y = hloubka / 2 – dvakrát vrátí původní tvar`, () => {
    const line = {
      kind: 'line',
      points: [
        { x: 0, y: 10 },
        { x: 40, y: 10 },
      ],
      closed: false,
      role: 'outline',
    } as const;
    const once = mirrorSymbolShape(line, 600);
    expect(once.kind === 'line' && once.points[0]).toEqual({ x: 0, y: 590 });
    expect(mirrorSymbolShape(once, 600)).toEqual(line);
    const arc = { kind: 'arc', center: { x: 0, y: 0 }, r: 5, from: 0, to: 90, role: 'outline' } as const;
    expect(mirrorSymbolShape(arc, 100)).toMatchObject({ center: { x: 0, y: 100 }, from: -0, to: -90 });
  });

  it(`${P}: tah vrcholu posune jen ten vrchol, oblouk se nemění`, () => {
    const line = {
      kind: 'line',
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      closed: false,
      role: 'outline',
    } as const;
    const moved = symbolWithVertex(line, 1, { x: 20, y: 5 });
    expect(moved.kind === 'line' && moved.points).toEqual([
      { x: 0, y: 0 },
      { x: 20, y: 5 },
    ]);
    const arc = { kind: 'arc', center: { x: 0, y: 0 }, r: 5, from: 0, to: 90, role: 'outline' } as const;
    expect(symbolWithVertex(arc, 0, { x: 1, y: 1 })).toBe(arc);
  });
});
