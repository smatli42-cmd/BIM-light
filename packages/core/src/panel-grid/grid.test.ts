import { describe, expect, it } from 'vitest';
import { describeGrid, mergeAt, mirrorGrid, panelsOf, setPanel, splitPanel } from './edit.ts';
import { cellBounds, layoutGrid, panelAt } from './layout.ts';
import { panel, split } from './types.ts';

const R = { x0: 0, z0: 0, x1: 1000, z1: 1500 };

describe('základ 18: mřížka polí', () => {
  it('základ 18 / velikosti: pevné díly, zbytek rovným dílem, přetečení se zmenší poměrně', () => {
    expect(cellBounds([null, null], 1000)).toEqual([0, 500, 1000]);
    expect(cellBounds([400, null], 1000)).toEqual([0, 400, 1000]);
    expect(cellBounds([800, 800], 1000)).toEqual([0, 500, 1000]);
  });

  it('základ 18 / rozložení: sloupek uprostřed ubere každému poli půl šířky, štulp žádnou', () => {
    const g = split('cols', [panel('turn'), panel('turn', 'right')]);
    const l = layoutGrid(g, R, 80);
    expect(l.panels.map((p) => [p.rect.x0, p.rect.x1])).toEqual([
      [0, 460],
      [540, 1000],
    ]);
    expect(l.bars).toHaveLength(1);
    const stulp = layoutGrid({ ...g, bar: 0 }, R, 80);
    expect(stulp.bars).toHaveLength(0);
    expect(stulp.panels[0]?.rect.x1).toBe(500);
  });

  it('základ 18 / řady shora: nadsvětlík 400 je nahoře', () => {
    const g = split('rows', [panel('tilt'), panel('tilt-turn')], [400, null], 0);
    const l = layoutGrid(g, R, 80);
    expect(l.panels[0]?.rect).toMatchObject({ z0: 1100, z1: 1500 });
    expect(panelAt(l, 500, 1200)?.path).toEqual([0]);
  });

  it('editor okna / Sloupek: dělení pole, změna otevírání, zrušení dělení, popis', () => {
    let g = splitPanel(panel('tilt-turn'), [], 'cols');
    g = setPanel(g, [1], { op: 'fixed' });
    expect(describeGrid(g)).toBe('2 pole: otvíravě-sklopné, pevné');
    g = splitPanel(g, [0], 'rows', 300);
    expect(panelsOf(g)).toHaveLength(3);
    g = mergeAt(g, [0, 1]);
    expect(panelsOf(g)).toHaveLength(2);
    expect(() => splitPanel(g, [5], 'cols')).toThrow(/není pole/);
  });

  it('ČSN EN 12519 / zrcadlení: sloupce opačně, závěsy na druhou stranu', () => {
    const g = split('cols', [panel('turn', 'left'), panel('fixed')], [300, null]);
    const m = mirrorGrid(g);
    expect(m.kind === 'split' && m.sizes).toEqual([null, 300]);
    expect(panelsOf(m).map((p) => [p.op, p.hinge])).toEqual([
      ['fixed', 'right'],
      ['turn', 'right'],
    ]);
  });
});
