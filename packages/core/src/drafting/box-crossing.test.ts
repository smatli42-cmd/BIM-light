// Výběr rámečkem zprava doleva (crossing) bere prvky, které rámeček protne nebo obsahuje (AutoCAD, pravidla-
// interakce: Výběr; připomínka uživatele 2026-12-13). Rámeček uvnitř uzavřené čáry ji nevybere – čára ho jen
// obklopuje, nedotýká se ho; šrafa a text (plocha) ano.
import { describe, expect, it } from 'vitest';
import { draftInRect } from './pick.ts';
import type { DraftItem } from './types.ts';

const T = 'pravidla-interakce / Výběr, připomínka uživatele 2026-12-13: rámeček zprava doleva';

const rect: DraftItem = {
  id: 'r',
  owner: { kind: 'titleBlock', titleBlockId: 'b' },
  shape: {
    kind: 'polyline',
    path: {
      points: [
        { x: 0, y: 0 },
        { x: 150, y: 0 },
        { x: 150, y: 30 },
        { x: 0, y: 30 },
      ],
      bulges: [0, 0, 0, 0],
      closed: true,
    },
  },
  pen: 1,
  lineType: 'solid',
  color: null,
  annotationLayerId: '',
  locked: false,
};

describe('rámeček zprava doleva a uzavřená čára', () => {
  it(`${T}: rámeček uvnitř obdélníku z čar ho nevybere`, () => {
    expect(draftInRect(rect, { x0: 35, y0: 5, x1: 100, y1: 25 }, true, 1)).toBe(false);
  });

  it(`${T}: rámeček přes hranu obdélníku ho vybere`, () => {
    expect(draftInRect(rect, { x0: 100, y0: 5, x1: 160, y1: 25 }, true, 1)).toBe(true);
  });
});
