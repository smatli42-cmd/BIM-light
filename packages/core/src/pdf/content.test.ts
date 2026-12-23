// Zápis obsahu stránky PDF: vzor čárkování a vadné souřadnice (zadání exportu PDF 2026-12-22, body 2 a 8).
import { describe, expect, it } from 'vitest';
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import { defaultPenTable } from '../style/pens.ts';
import { palette } from './colors.ts';
import { Content } from './content.ts';
import { paintDrawing, type PaintTarget } from './paint.ts';

const res = { layer: (n: string) => n, alpha: () => 'A' };

describe('export PDF: obsah stránky', () => {
  it('export PDF 2: posun vzoru čárkování není nikdy záporný a vzor nezmění', () => {
    const c = new Content(res, false);
    c.stroke('#000000', 0.1, [2, 1], 0, -4);
    c.stroke('#000000', 0.1, [2], 0, -1);
    expect(c.toString()).toContain('[2 1] 2 d');
    expect(c.toString()).toContain('[2] 3 d');
  });

  it('export PDF 8: čára s neplatnou souřadnicí se vynechá a spočítá, ostatní zůstanou', () => {
    const c = new Content(res, true);
    const line = (x: number): Primitive =>
      ({
        kind: 'line',
        points: [{ x: 0, y: 0 }, { x, y: 5 }],
        closed: false,
        stroke: { pen: 3, color: '#000000', lineType: 'solid' },
        source: { role: 'obrys' },
      }) as unknown as Primitive; // prettier-ignore
    const target = {
      out: c,
      palette: palette('color'),
      pens: defaultPenTable(),
      at: (p: { x: number; y: number }) => p,
      scale: 1,
      clip: { x0: 0, y0: 0, x1: 100, y1: 100 },
      layersOf: () => ['Stěny'],
    } as unknown as PaintTarget;
    const drawing = { primitives: [line(10), line(Infinity), line(NaN), line(20)] } as unknown as Drawing;
    expect(paintDrawing(target, drawing)).toBe(2);
    c.layers([]);
    const ops = c.toString().split('\n');
    expect(ops.filter((o) => o === 'S')).toHaveLength(2);
    expect(ops.filter((o) => o.endsWith('BDC'))).toHaveLength(ops.filter((o) => o === 'EMC').length);
    expect(c.toString()).not.toMatch(/NaN|Infinity/);
  });
});
