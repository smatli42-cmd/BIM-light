import { describe, expect, it } from 'vitest';
import { describeGrid, mergeAt, mirrorGrid, panelsOf, partSizes, setPanel, splitPanel } from './edit.ts';
import { divideTargets } from './targets.ts';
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
    expect(l.bars.map((b) => [b.index, b.rect.x0, b.rect.x1])).toEqual([[0, 460, 540]]);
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

  it('maketa-editor-typu / 5.5 přepis kóty: díl má zadanou velikost, zbytek dopočte soused', () => {
    expect(partSizes([700, null], 0, 500)).toEqual([500, null]);
    // Přepsaný „zbytek“: druhý díl se uvolní, jinak by se obě velikosti poměrně zmenšily.
    expect(partSizes([700, null], 1, 500)).toEqual([null, 500]);
    expect(partSizes([400, 400, null], 2, 300)).toEqual([400, null, 300]);
    expect(partSizes([400, null, null], 1, 300)).toEqual([400, 300, null]);
    expect(partSizes([400, null], 0, null)).toEqual([null, null]);
    expect(() => partSizes([null, null], 2, 300)).toThrow(/2 dílů/);
  });

  it('standard-rucni-kresleni 2.3 (RK6) / přichycení dělení: osa, stejné díly, zákryt, souměrně', () => {
    // Nadsvětlík přes celou šířku se sloupkem 300 od kraje, dole jedno pole.
    const g = split('rows', [split('cols', [panel('fixed'), panel('fixed')], [300, null]), panel('turn')]);
    const { splits } = layoutGrid(g, { x0: 80, z0: 80, x1: 920, z1: 1420 }, 80);
    const all = divideTargets(splits, { dir: 'cols', from: 80, to: 920, size: 1000 });
    expect(all.map((t) => [Math.round(t.at), t.label])).toEqual([
      [500, 'osa otvoru'],
      [360, 'třetina'],
      [640, 'třetina'],
      [380, 'v ose dělení'],
      [620, 'souměrně'],
    ]);
    // Tažená hranice není cílem sama sobě; příčka má místo osy střed výšky.
    const own = { dir: 'cols', from: 80, to: 920, size: 1000, skip: { path: [0], index: 0 } } as const;
    expect(divideTargets(splits, own).map((t) => t.label)).not.toContain('v ose dělení');
    const rows = divideTargets(splits, { dir: 'rows', from: 80, to: 1420, size: 1500 });
    expect(rows[0]).toEqual({ at: 750, label: 'střed výšky' });
  });
});
