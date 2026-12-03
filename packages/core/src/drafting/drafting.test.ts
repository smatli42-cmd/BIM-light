// Testy 2D kresby (základ 22, docs/STAV-kresba-2d.md): geometrie tvarů, kresba s perem, výběr, zrcadlení.
import { describe, expect, it } from 'vitest';
import { createDefaultDisplay } from '../style/presets/create.ts';
import { sequentialIds } from '../ids/index.ts';
import { drawDraft } from './draw.ts';
import { hatchArea, keyholePolygon, shapeLength, shapeSegments } from './path.ts';
import { draftDistance, draftsInRect, insideHatch } from './pick.ts';
import { mapShape, shapeVertices, withVertex } from './transform.ts';
import type { DraftItem, DraftPath, DraftShape } from './types.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { Model } from '../model/types.ts';

const square = (s: number, x = 0, y = 0): DraftPath => ({
  points: [
    { x, y },
    { x: x + s, y },
    { x: x + s, y: y + s },
    { x, y: y + s },
  ],
  bulges: [0, 0, 0, 0],
  closed: true,
});

const item = (shape: DraftShape): DraftItem => ({
  id: 'd1',
  owner: { kind: 'storey', storeyId: 's1' },
  shape,
  pen: 3,
  lineType: 'dashed',
  color: null,
  annotationLayerId: 'l',
  locked: false,
});

describe('základ 22 / 2D kresba: geometrie', () => {
  it('základ 22: kružnice = dva půloblouky, obvod 2πr', () => {
    const c: DraftShape = { kind: 'circle', center: { x: 0, y: 0 }, radius: 1000 };
    expect(shapeSegments(c)).toHaveLength(2);
    expect(shapeLength(c)).toBeCloseTo(2 * Math.PI * 1000, 3);
  });

  it('základ 22: řetězová čára s obloukovým úsekem (bulge 1 = půlkruh)', () => {
    const p: DraftShape = {
      kind: 'polyline',
      path: {
        points: [
          { x: 0, y: 0 },
          { x: 2000, y: 0 },
          { x: 2000, y: 1000 },
        ],
        bulges: [0, 1],
        closed: false,
      },
    };
    expect(shapeLength(p)).toBeCloseTo(2000 + Math.PI * 500, 3);
  });

  it('základ 22: šrafa s ostrůvkem – plocha bez otvoru, bod v ostrůvku není uvnitř', () => {
    const h: DraftShape = {
      kind: 'hatch',
      boundary: square(4000),
      holes: [square(1000, 1000, 1000)],
      hatchId: null,
      hatchPen: 1,
      fillColor: '#ccc',
      outline: true,
    };
    expect(hatchArea(h)).toBeCloseTo(15e6, 0);
    expect(insideHatch(item(h), { x: 3000, y: 3000 })).toBe(true);
    expect(insideHatch(item(h), { x: 1500, y: 1500 })).toBe(false);
    expect(keyholePolygon(h.boundary, h.holes).length).toBe(4 + 4 + 2);
  });
});

describe('základ 22 / 2D kresba: úpravy tvaru', () => {
  it('zrcadlení obrátí oblouk (začátek ↔ konec), délka zůstane', () => {
    const a: DraftShape = { kind: 'arc', center: { x: 0, y: 0 }, radius: 1000, start: 0, end: Math.PI / 2 };
    const m = mapShape(a, (p) => ({ x: -p.x, y: p.y }), true);
    expect(m.kind === 'arc' && m.radius).toBe(1000);
    expect(shapeLength(m)).toBeCloseTo(shapeLength(a), 6);
    const [s, e] = shapeVertices(m);
    expect(s?.x).toBeCloseTo(0, 6);
    expect(e?.x).toBeCloseTo(-1000, 6);
  });

  it('úchyt kružnice 1 mění poloměr, úchyt čáry 1 posune konec', () => {
    const c = withVertex({ kind: 'circle', center: { x: 0, y: 0 }, radius: 100 }, 1, { x: 0, y: 500 });
    expect(c.kind === 'circle' && c.radius).toBe(500);
    const l = withVertex({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 1, y: 1 } }, 1, { x: 9, y: 9 });
    expect(l.kind === 'line' && l.b).toEqual({ x: 9, y: 9 });
  });
});

describe('základ 32 / 2D kresba: kresba jen s číslem pera', () => {
  const display = createDefaultDisplay(sequentialIds(500));
  const model = { display, drafts: {} } as unknown as Model;
  const g = { projectionPen: 3, lineColor: '#000', lineType: 'dashed' } as ResolvedEffect;

  it('čára nese pero a typ čáry, kružnice je uzavřená', () => {
    const [p] = drawDraft(model, item({ kind: 'circle', center: { x: 0, y: 0 }, radius: 500 }), g);
    expect(p?.kind).toBe('line');
    if (p?.kind !== 'line') return;
    expect(p.closed).toBe(true);
    expect(p.stroke).toEqual({ pen: 3, color: '#000', lineType: 'dashed' });
  });

  it('šrafa: primitivum šrafy pod obrysem, bez šrafy z knihovny = jen výplň', () => {
    const h: DraftShape = {
      kind: 'hatch',
      boundary: square(1000),
      holes: [],
      hatchId: null,
      hatchPen: 1,
      fillColor: '#eee',
      outline: false,
    };
    const prims = drawDraft(model, item(h), g);
    expect(prims.map((p) => p.kind)).toEqual(['hatch']);
  });
});

describe('pravidla-interakce / výběr: 2D kresba', () => {
  it('vzdálenost k čáře a výběr rámečkem zleva (celé) a zprava (protnuté)', () => {
    const d = item({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } });
    expect(draftDistance(d, { x: 500, y: 30 })).toBeCloseTo(30, 6);
    const display = createDefaultDisplay(sequentialIds(500));
    const layer = Object.values(display.layers).find((l) => l.name === 'Kresba 2D');
    const view = { styleId: Object.keys(display.styles)[0], local: {}, elementOverrides: {}, name: 'p' };
    const drafts = { d1: { ...d, annotationLayerId: layer?.id } };
    const model = { display, drafts, groups: {} } as unknown as Model;
    const owner = { kind: 'storey', storeyId: 's1' } as const;
    const r = { x0: -10, y0: -10, x1: 600, y1: 10 };
    expect(draftsInRect(model, view as never, owner, r, false)).toEqual([]);
    expect(draftsInRect(model, view as never, owner, r, true)).toEqual(['d1']);
  });
});
