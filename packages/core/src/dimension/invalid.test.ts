// Revize 28-1: kóta s odkazem na prvek, který v modelu není (soubor s visícím odkazem), se měří jako
// „nelze“ (NaN, žádné rozvržení) – bez výjimky; z řady vypadne jen ona a nic dalšího nezablokuje.
import { describe, expect, it } from 'vitest';
import { lockViolations } from '../constraints/locks.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { viewDimensionSettings } from '../style/dimension-settings.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { viewDimensionLayouts } from '../view/dimension-layouts.ts';
import { dimensionLine } from './align.ts';
import { layoutDimension } from './layout.ts';
import { dimensionProblem, measureDimension } from './measure.ts';
import type { Dimension } from './types.ts';

/** Tři rovnoběžné stěny a řada dvou kót mezi nimi; první kóta pak dostane odkaz na neexistující stěnu. */
function setup(locked = false) {
  const f = fixture();
  const walls = [0, 3000, 7000].map((x) => f.line(vec(x, 0), vec(x, 4000)));
  const dim = (a: number, b: number) =>
    f.run('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: walls[a], face: 'ref' },
        { wallId: walls[b], face: 'ref' },
      ],
      viewId: f.viewId,
    })[0]!;
  const ids = [dim(0, 1), dim(1, 2)];
  f.run('dimension.setAlignGroup', { dimensionIds: ids, groupId: 'rada-1' });
  if (locked) f.run('dimension.setLocked', { dimensionId: ids[0], locked: true });
  const d = f.model.dimensions[ids[0]!] as Extract<Dimension, { kind: 'linear' }>;
  const refs = [{ ...d.refs[0], wallId: 'neni' }, d.refs[1]];
  const bad = { ...f.model, dimensions: { ...f.model.dimensions, [d.id]: { ...d, refs } } } as Model;
  f.editor.load(bad);
  return { f, badId: ids[0]!, okId: ids[1]!, walls };
}
const dimOf = (f: Fixture, id: string) => f.model.dimensions[id]!;

describe('revize 28-1: kóta s neplatným odkazem', () => {
  it('revize 28-1: měření vrací „nelze“ (NaN) a rozvržení nic – bez výjimky', () => {
    const { f, badId, okId } = setup();
    const bad = dimOf(f, badId);
    expect(dimensionProblem(f.model, bad)).toBe('Stěna neni neexistuje');
    expect(dimensionProblem(f.model, dimOf(f, okId))).toBeNull();
    expect(measureDimension(f.model, bad)).toBeNaN();
    const set = viewDimensionSettings(f.model.display, f.model.views[f.viewId]!);
    expect(layoutDimension(f.model, bad, 50, set)).toBeNull();
    expect(dimensionLine(f.model, bad)).toBeNull();
  });

  it('revize 28-1: vadná kóta v zarovnané řadě vynechá jen sebe, sousední kóta řady se nakreslí', () => {
    const { f, badId, okId } = setup();
    expect(dimOf(f, okId).alignGroupId).toBe(dimOf(f, badId).alignGroupId);
    const d = drawView(f.model, f.viewId);
    expect(d.skipped).toEqual([{ kind: 'dimension', id: badId, reason: 'Stěna neni neexistuje' }]);
    expect(d.primitives.some((p) => p.source.dimensionId === okId)).toBe(true);
    expect(viewDimensionLayouts(f.model, f.model.views[f.viewId]!).map((p) => p.dim.id)).toEqual([okId]);
  });

  it('revize 28-1: zamčená vadná kóta není porušený zámek a neblokuje další příkazy', () => {
    const { f, walls } = setup(true);
    expect(lockViolations(f.model)).toEqual([]);
    const r = f.editor.execute('wall.move', { wallIds: [walls[2]], vector: vec(500, 0) });
    expect(r.ok ? '' : r.error.message).toBe('');
  });

  it('revize 28-1: dotaz dimension.list vrátí u vadné kóty hodnotu null a důvod', () => {
    const { f, badId, okId } = setup();
    const r = f.editor.query('dimension.list', {});
    const rows = (r.ok ? r.data : []) as { id: string; value: number | null; problem?: string }[];
    expect(rows.find((x) => x.id === badId)).toMatchObject({ value: null, problem: 'Stěna neni neexistuje' });
    expect(rows.find((x) => x.id === okId)?.value).toBe(4000);
    expect(rows.find((x) => x.id === okId)?.problem).toBeUndefined();
  });

  it('revize 28-1: příkaz nad vadnou kótou se odmítne hláškou (ne výjimkou) a kótu jde smazat', () => {
    const { f, badId } = setup();
    const r = f.editor.execute('dimension.setValue', { dimensionId: badId, value: 2500 });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error.message).toBe('Hodnotu kóty nelze nastavit');
    f.run('dimension.delete', { dimensionIds: [badId] });
    expect(f.model.dimensions[badId]).toBeUndefined();
    expect(drawView(f.model, f.viewId).skipped).toEqual([]);
  });
});
