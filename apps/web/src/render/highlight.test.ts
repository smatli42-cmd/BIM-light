// Grafika výběru (standard ručního kreslení 2.14, pokyn uživatele 2026-12-15: „každá zvýrazněná čára nejenom
// změní barvu, ale o něco se ztlustí“): +2 px pod kurzorem, +3 px vybraná – nad skutečnou tloušťkou, stejně
// při každém měřítku i s vlasovými čarami.
import { defaultPenTable, type Primitive } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../canvas/viewport.ts';
import { drawMarked, MARK_PX } from './highlight.ts';
import { drawPrimitive, type RenderContext } from './primitives.ts';

const T = 'standard-rucni-kresleni 2.14';

/** Náhradní plátno: pamatuje tloušťku a barvu posledního tahu. */
function ctx() {
  const last = { width: 0, color: '' };
  const noop = () => undefined;
  const c = {
    lineWidth: 0,
    strokeStyle: '',
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    setLineDash: noop,
    stroke() {
      last.width = c.lineWidth;
      last.color = c.strokeStyle;
    },
  };
  return { c: c as unknown as CanvasRenderingContext2D, last };
}

const LINE: Primitive = {
  kind: 'line',
  points: [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
  ],
  closed: false,
  stroke: { pen: 1, color: '#000', lineType: 'solid' },
  source: { elementId: 'x' },
} as unknown as Primitive;

function width(scale: number, hairline: boolean, mark: 'hover' | 'select' | null) {
  const { c, last } = ctx();
  const r: RenderContext = { ctx: c, v: new Viewport(), pens: defaultPenTable(), scale, hairline };
  if (mark) drawMarked(r, LINE, mark);
  else drawPrimitive(r, LINE);
  return last;
}

describe(`${T}: zvýrazněná čára je barevná a tlustší o pevný počet px`, () => {
  it(`${T}: pod kurzorem +2 px, vybraná +3 px nad skutečnou tloušťkou`, () => {
    const base = width(100, false, null).width;
    expect(width(100, false, 'hover').width).toBe(base + MARK_PX.hover);
    expect(width(100, false, 'select').width).toBe(base + MARK_PX.select);
    expect(MARK_PX).toMatchObject({ hover: 2, select: 3 });
    expect(width(100, false, 'select').color).not.toBe('#000');
  });

  it(`${T}: ztluštění nezávisí na měřítku a platí i pro vlasové čáry`, () => {
    for (const scale of [1, 50, 500])
      expect(width(scale, false, 'select').width - width(scale, false, null).width).toBe(3);
    expect(width(100, true, 'hover').width).toBe(1 + 2);
  });
});
