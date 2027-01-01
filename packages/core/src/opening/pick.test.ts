import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { openingAt, openingsUnder, snapOpening } from './pick.ts';

describe('plan-steny / Z4: výběr a přichytávání otvoru (základ 20)', () => {
  it('klik do otvoru vybere otvor, mimo něj nic', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    const [o] = f.run('opening.create', { wallId: w, offset: 2000, width: 1200 });
    const view = f.model.views[f.viewId]!;
    expect(openingAt(f.model, view, vec(2600, 150), 5)).toBe(o);
    expect(openingAt(f.model, view, vec(1000, 150), 5)).toBeNull();
  });

  it('přichytí ke středu stěny, k líci v rohu, k sousednímu otvoru a k ose otvoru v jiné stěně', () => {
    const f = fixture();
    const [, top, , bottom] = room(f);
    // Horní stěna jde zleva doprava (0 → 4000), vnitřní líc začíná v x = 0.
    expect(snapOpening(f.model, top, 2030, 1000, 50)).toEqual({ offset: 1500, label: 'střed stěny' });
    expect(snapOpening(f.model, top, 520, 1000, 50)).toEqual({ offset: 0, label: 'líc' });
    f.run('opening.create', { wallId: top, offset: 0, width: 900 });
    expect(snapOpening(f.model, top, 1420, 1000, 50).label).toBe('otvor');
    f.run('opening.create', { wallId: bottom, offset: 1000, width: 800 });
    // Spodní stěna jde zprava doleva (4000 → 0): střed otvoru je v x = 2600.
    expect(snapOpening(f.model, top, 2580, 1000, 50)).toEqual({ offset: 2100, label: 'osa otvoru' });
  });

  it('standard-rucni-kresleni 2.10 / zkušební stavby 4-7: bez přichycení se poloha zaokrouhlí na 10 mm', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(8000, 0));
    expect(snapOpening(f.model, w, 2513.8, 900, 20)).toEqual({ offset: 2060, label: null });
    expect(snapOpening(f.model, w, 2513.8, 900, 2, undefined, 1).offset).toBe(2064);
  });
});

describe('plan-steny / Z4: výběr stěny přerušené otvorem (oprava)', () => {
  it('stěna jde vybrat kliknutím i do menší části vedle otvoru a rámečkem', async () => {
    const { wallsAt, selectableWallGeometry } = await import('../selection/pick.ts');
    const { boxSelect } = await import('../selection/box.ts');
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    const [o] = f.run('opening.create', { wallId: w, offset: 1400, width: 1200 });
    const view = f.model.views[f.viewId]!;
    expect(wallsAt(selectableWallGeometry(f.model, view), vec(500, 150), 1)).toEqual([w]);
    const r = { x0: -100, y0: -100, x1: 6100, y1: 400 };
    expect(boxSelect(f.model, view, r, false)).toMatchObject({ wallIds: [w], openingIds: [o] });
  });
});

const V = 'nálezy z praxe 1. 1. 2027 / výběr okna ve vikýři';

/** Dlouhý prázdný otvor obvodové stěny založený dřív než okna čelní stěny vikýře ve stejném místě. */
function dormerFront() {
  const f = fixture();
  const below = f.line(vec(0, 0), vec(10000, 0));
  const [hole] = f.run('opening.create', { wallId: below, offset: 200, width: 9600 });
  const front = f.line(vec(0, 0), vec(10000, 0));
  const [small] = f.run('opening.create', { wallId: front, offset: 5000, width: 900 });
  const [window] = f.run('window.place', { wallId: front, template: 'okno-1k', offset: 2000, sill: 900 });
  const under = (x: number, y = 150, tol = 5) =>
    openingsUnder(f.model, f.model.views[f.viewId]!, vec(x, y), tol);
  return { f, hole, small, window, under, view: () => f.model.views[f.viewId]! };
}

describe(V, () => {
  it(`${V}: okno má přednost před dlouhým prázdným otvorem pod ním, menší prázdný před větším; vrací všechny`, () => {
    const d = dormerFront();
    expect(d.under(2300)).toEqual([d.window, d.hole]);
    expect(openingAt(d.f.model, d.view(), vec(2300, 150), 5)).toBe(d.window);
    expect(d.under(5400)).toEqual([d.small, d.hole]);
    expect(d.under(8000)).toEqual([d.hole]);
  });

  it(`${V}: ze dvou otvorů vedle sebe ten, ve kterém bod leží, i když sousední je menší`, () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(8000, 0));
    const [narrow] = f.run('opening.create', { wallId: w, offset: 1000, width: 600 });
    const [wide] = f.run('opening.create', { wallId: w, offset: 1620, width: 1500 });
    const at = (x: number) => openingsUnder(f.model, f.model.views[f.viewId]!, vec(x, 150), 50);
    expect(at(1630)).toEqual([wide, narrow]);
    expect(at(1590)).toEqual([narrow, wide]);
  });

  it(`${V}: skryté okno se nevybere, zbude otvor pod ním`, () => {
    const d = dormerFront();
    d.f.run('view.hideElements', { viewId: d.f.viewId, elementIds: [d.window] });
    expect(d.under(2300)).toEqual([d.hole]);
  });
});
