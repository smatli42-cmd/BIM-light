// Nabídka Kóta s položkou Celá stěna a tlačítko Okótovat otvory (návrhy 12-30 A7).
import { measureDimension, type Dimension } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';
import { toolBench } from '../../testing/tool-bench.ts';
import { MODEL_SET } from './main-sets.ts';

installPanelDom();
const { dimensionChoice, dimensionEntry } = await import('./MainPalette.tsx');
const { OpeningDimButton } = await import('../infobox/DimItems.tsx');

const A7 = 'návrhy 12-30 / A7';

describe(A7, () => {
  it(`${A7}: nabídka Kóta má dosavadních devět položek a Celou stěnu`, () => {
    const dim = MODEL_SET.groups.flatMap((g) => g.tools).find((x) => x.id === 'dim');
    const labels = dim?.family?.flatMap((x) => x.menu ?? [x]).map((x) => x.label);
    expect(labels).toEqual([
      'Kóta',
      'Celá stěna',
      'Zarovnaná kóta 2D',
      'Úhel 2D',
      'Přepsat hodnotu kóty',
      'Úhel',
      'Výšková kóta',
      'Poloměr',
      'Průměr',
      'Délka oblouku',
    ]);
  });

  it(`${A7}: Celá stěna zvolí nástroj Kóta s celou stěnou, další zapnutí nástroje způsob nechá`, () => {
    const { s } = toolBench();
    dimensionEntry(s, 'wall').run(undefined as never);
    expect([s.tool.id, s.options.dimPick]).toEqual(['dimension', 'wall']);
    expect(dimensionEntry(s, 'wall').pressed).toBe(true);
    s.setTool('select');
    s.setTool('dimension');
    expect(s.options.dimPick).toBe('wall');
    // Položka Kóta v nabídce vrátí jednotlivé líce.
    dimensionChoice(s).choose?.();
    expect(s.options.dimPick).toBe('faces');
    expect(dimensionChoice(s).pressed).toBe(true);
  });

  const house = () => {
    const b = toolBench();
    const { s } = b;
    const walls = [
      b.wall({ x: 0, y: 0 }, { x: 8000, y: 0 }),
      b.wall({ x: 0, y: 5000 }, { x: 8000, y: 5000 }),
    ] as const;
    const opening = (wallId: string, offset: number, width: number) =>
      make(s, 'opening.create', { wallId, offset, width, height: 1500, sill: 900 });
    return { ...b, walls, opening };
  };
  const dims = (s: { model: { dimensions: Record<string, Dimension> } }) => Object.values(s.model.dimensions);

  it(`${A7}: okna 900 a 1 500 v jedné stěně dostanou dvě kóty v jedné řadě, shodně s příkazem AI`, () => {
    const { s, walls, opening } = house();
    const ids = [opening(walls[0], 1000, 900), opening(walls[0], 4000, 1500)];
    s.selection.only('openingIds', ids);
    const before = s.model;
    const p = panel(() => <OpeningDimButton s={s} ids={ids} />);
    expect(p.text('openings-dim')).toBe('Okótovat otvory');
    p.click('openings-dim');
    const made = dims(s);
    expect(made.map((d) => Math.round(measureDimension(s.model, d)))).toEqual([900, 1500]);
    expect(new Set(made.map((d) => d.kind === 'linear' && Math.round(d.offset))).size).toBe(1);
    s.undo();
    expect(s.model).toBe(before);
    s.run('dimension.openings', { openingIds: ids, viewId: s.viewId });
    const plain = (list: Dimension[]) => list.map((d) => ({ ...d, id: '', alignGroupId: '' }));
    expect(plain(dims(s))).toEqual(plain(made));
  });

  it(`${A7}: okna ve dvou stěnách mají u každé stěny vlastní řadu, jeden krok Zpět`, () => {
    const { s, walls, opening } = house();
    const ids = [opening(walls[0], 1000, 900), opening(walls[1], 1000, 1500)];
    const before = s.model;
    panel(() => <OpeningDimButton s={s} ids={ids} />).click('openings-dim');
    const of = dims(s).map((d) => (d.kind === 'linear' && 'wallId' in d.refs[0] ? d.refs[0].wallId : ''));
    expect(of).toEqual([...walls]);
    expect(dims(s).map((d) => Math.round(measureDimension(s.model, d)))).toEqual([900, 1500]);
    s.undo();
    expect(s.model).toBe(before);
  });
});
