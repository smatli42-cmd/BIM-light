// Oříznout 2D kresbu po kusech (připomínka uživatele 2026-12-16 k TR; AutoCAD TRIM v rychlém režimu).
import { describe, expect, it } from 'vitest';
import type { Boundary } from '../trim/plan.ts';
import { draftExtendPiece, draftTrim } from './trim.ts';
import type { DraftShape } from './types.ts';

const line = (ax: number, ay: number, bx: number, by: number): Boundary['curves'][number] => ({
  kind: 'line',
  start: { x: ax, y: ay },
  end: { x: bx, y: by },
});
const bound = (...curves: Boundary['curves']): Boundary[] => [{ elementId: 'b', curves }];
const rect = (x0: number, y0: number, x1: number, y1: number): DraftShape => ({
  kind: 'polyline',
  path: {
    points: [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ],
    bulges: [0, 0, 0, 0],
    closed: true,
  },
});
const pts = (s: DraftShape) => (s.kind === 'polyline' ? s.path.points : s.kind === 'line' ? [s.a, s.b] : []);

describe('připomínka uživatele 2026-12-16 / Oříznout (TR) po kusech', () => {
  it('připomínka 2026-12-16 / TR 1: obdélník přes čtverec – odřízne se jen kus horní hrany, ne celá část mimo čtverec', () => {
    // Obdélník 0..4000 × 0..1000, čtverec (hranice) 1000..3000 × -1000..3000: protíná dolní i horní hranu.
    const sq = bound(
      line(1000, -1000, 3000, -1000),
      line(3000, -1000, 3000, 3000),
      line(3000, 3000, 1000, 3000),
      line(1000, 3000, 1000, -1000),
    );
    // Klik na horní hranu vlevo od čtverce (x 500, y 1000): zmizí jen úsek 0..1000 horní hrany.
    const t = draftTrim(rect(0, 0, 4000, 1000), { x: 500, y: 1000 }, sq);
    expect(t.mode).not.toBe('none');
    if (t.mode === 'none') return;
    expect(t.removed).toHaveLength(1);
    expect(pts(t.removed[0]!)).toEqual([
      { x: 1000, y: 1000 },
      { x: 0, y: 1000 },
    ]);
    // Zůstane otevřená řetězová čára: z (0, 1000) přes levou, dolní a pravou hranu do (1000, 1000).
    expect(t.pieces).toHaveLength(1);
    const p = pts(t.pieces[0]!);
    expect(p[0]).toEqual({ x: 0, y: 1000 });
    expect(p[p.length - 1]).toEqual({ x: 1000, y: 1000 });
    expect(p).toHaveLength(5);
  });

  it('připomínka 2026-12-16 / TR 2: úsečka, která se jiných čar dotýká jen konci, se celá smaže', () => {
    const edges = bound(line(-1000, 0, 1000, 0), line(-1000, 2000, 1000, 2000));
    const t = draftTrim({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 0, y: 2000 } }, { x: 0, y: 900 }, edges);
    expect(t.mode).toBe('delete');
    if (t.mode === 'none') return;
    expect(t.pieces).toEqual([]);
    expect(t.removed).toHaveLength(1);
  });

  it('připomínka 2026-12-16 / TR 3: otevřená řetězová čára bez průsečíku – zmizí jen úsek pod kurzorem', () => {
    const l: DraftShape = {
      kind: 'polyline',
      path: {
        points: [
          { x: 0, y: 0 },
          { x: 1000, y: 0 },
          { x: 1000, y: 1000 },
        ],
        bulges: [0, 0],
        closed: false,
      },
    };
    const t = draftTrim(l, { x: 1000, y: 600 }, []);
    expect(t.mode).toBe('end');
    if (t.mode === 'none') return;
    expect(t.pieces.map(pts)).toEqual([
      [
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
      ],
    ]);
  });

  it('připomínka 2026-12-16 / EX: náhled prodloužení = jen nový kus od starého konce k hranici', () => {
    const s: DraftShape = { kind: 'line', a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } };
    expect(pts(draftExtendPiece(s, 'end', { x: 3000, y: 0 })!)).toEqual([
      { x: 1000, y: 0 },
      { x: 3000, y: 0 },
    ]);
  });
});
