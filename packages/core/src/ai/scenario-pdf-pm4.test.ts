// AI scénář – obrysy dílů pro porovnání s výkresem (navrh-pdf-podklad 6.2, PM4 bod 5): AI postaví skříňku
// JSON voláními a dotazem element.outline2d přečte obrysy dílů v půdorysu a v pohledu zepředu (stejná čísla
// jako rozměry skříně); to je vstup nástroje mostu pdf_compare.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-pdf-podklad 6.2 / PM4 bod 5';

interface Outlines {
  view: string;
  elements: {
    elementId: string;
    parts: {
      partId: string;
      name: string;
      hidden?: boolean;
      box: { x0: number; y0: number; x1: number; y1: number };
    }[];
  }[];
}

describe(`AI scénář: ${P}`, () => {
  it(`${P}: element.outline2d – obálka dílů = rozměry skříně, v půdorysu zakryté díly hidden`, () => {
    const c = start();
    const [left] = room(c);
    const id = must(
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 300, y: 300 },
        ...{ width: 800, height: 720, depth: 560, plinth: 0, shelves: 0, doors: 0 },
      })[0],
    );
    const front = c.ai.call<Outlines>('element.outline2d', { elementIds: [id], view: 'front' });
    const parts = must(front.elements[0]).parts;
    const span = (k: 'x0' | 'y0' | 'x1' | 'y1', f: (...v: number[]) => number) =>
      f(...parts.map((p) => p.box[k]));
    expect([span('x0', Math.min), span('y0', Math.min), span('x1', Math.max), span('y1', Math.max)]).toEqual([
      0, 0, 800, 720,
    ]);
    const plan = c.ai.call<Outlines>('element.outline2d', { elementIds: [id], view: 'plan' });
    expect(must(plan.elements[0]).parts.some((p) => p.hidden)).toBe(true);
  });
});
