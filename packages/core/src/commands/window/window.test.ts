import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture, room } from '../../testing/fixture.ts';
import { fillPlace } from '../../window/place.ts';

function setup() {
  const f = fixture();
  const walls = room(f, 6000, 4000);
  const fails = (name: string, params: unknown) => {
    const r = f.editor.execute(name, params);
    return r.ok ? null : r.error.message;
  };
  return { f, walls, fails };
}

describe('katalog okna-dveře: příkazy', () => {
  it('katalog okna-dveře 1, 21: šablona se při vložení zkopíruje jako typ O1, otvor má rozměr typu', () => {
    const { f, walls } = setup();
    const [o, t] = f.run('window.place', { wallId: walls[1], template: 'okno-2k', center: vec(3000, 4000) });
    const op = f.model.openings[o as string];
    const type = f.model.windowTypes[t as string];
    expect(type).toMatchObject({ mark: 'O1', kind: 'window', ifcClass: 'IfcWindowType', width: 1500 });
    expect(type?.library?.itemId).toBe('okno-2k');
    expect(op).toMatchObject({ width: 1500, height: 1500, sill: 900, offset: 2250 });
    // Druhé okno téže šablony použije stejný typ.
    const [o2, t2] = f.run('window.place', { wallId: walls[1], template: 'okno-2k', offset: 300 });
    expect(t2).toBeUndefined();
    expect(f.model.openings[o2 as string]?.fill?.typeId).toBe(t);
    const [, d] = f.run('window.place', { wallId: walls[0], template: 'dvere-1k', offset: 500 });
    expect(f.model.windowTypes[d as string]?.mark).toBe('D1');
  });

  it('katalog okna-dveře 5: okno se otvírá dovnitř místnosti (líc blíž ke středu)', () => {
    const { f, walls } = setup();
    const [o] = f.run('window.place', { wallId: walls[1], template: 'okno-1k', offset: 1000 });
    const p = fillPlace(f.model, f.model.openings[o as string]!);
    // Horní stěna y = 4000, tloušťka jde ven (y > 4000): vnější líc je ten vzdálenější od středu.
    const ext = p!.vExt;
    // Normála horní stěny (kreslené zleva doprava) míří k +y, tedy ven: vnější líc je o 300 výš.
    expect(ext).toBe(300);
    expect(p!.inward).toBe(-1);
    f.run('opening.flipFill', { openingIds: [o], side: true });
    expect(fillPlace(f.model, f.model.openings[o as string]!)!.vExt).not.toBe(ext);
  });

  it('katalog okna-dveře 4: změna rozměru typu přepočítá instance kolem středu; instance rozměr nemění', () => {
    const { f, walls, fails } = setup();
    const [o, t] = f.run('window.place', { wallId: walls[1], template: 'okno-1k', offset: 2000 });
    f.run('windowType.update', { typeId: t, width: 1100, frame: { color: '#ffffff' } });
    expect(f.model.openings[o as string]).toMatchObject({ width: 1100, offset: 1900 });
    expect(f.model.windowTypes[t as string]?.frame).toMatchObject({ color: '#ffffff', width: 50 });
    expect(fails('opening.update', { openingIds: [o], width: 900 })).toMatch(/určuje typ/);
    expect(fails('windowType.update', { typeId: t, width: 9000 })).toMatch(/vyčníval/);
    expect(fails('windowType.delete', { typeId: t })).toMatch(/instancí/);
  });

  it('katalog okna-dveře 9: členění klikem, převzít a zrušit členění, duplikát s novou značkou', () => {
    const { f } = setup();
    const [a] = f.run('windowType.create', { template: 'okno-1k' });
    const [b] = f.run('windowType.create', { template: 'okno-pevne' });
    f.run('windowType.splitPanel', { typeId: a, path: [], dir: 'cols' });
    f.run('windowType.setPanel', { typeId: a, path: [1], op: 'fixed' });
    f.run('windowType.copyGrid', { typeId: b, fromTypeId: a });
    expect(f.model.windowTypes[b as string]?.grid).toEqual(f.model.windowTypes[a as string]?.grid);
    f.run('windowType.resetGrid', { typeId: a });
    expect(f.model.windowTypes[a as string]?.grid.kind).toBe('panel');
    const [c] = f.run('windowType.duplicate', { typeId: a });
    expect(f.model.windowTypes[c as string]?.mark).toBe('O3');
  });

  it('katalog okna-dveře 3: výplň existujícího otvoru a její odebrání', () => {
    const { f, walls } = setup();
    const [o] = f.run('opening.create', {
      wallId: walls[0],
      offset: 1000,
      width: 1200,
      sill: 0,
      height: 2100,
    });
    f.run('opening.setFill', { openingIds: [o], template: 'dvere-1k' });
    expect(f.model.openings[o as string]).toMatchObject({ width: 900, height: 1970, offset: 1150, sill: 0 });
    f.run('opening.removeFill', { openingIds: [o] });
    expect(f.model.openings[o as string]?.fill).toBeUndefined();
  });

  it('fronta 16-2: neplatné velikosti, závěsy, výplň a vlastnosti typu okna příkaz odmítne', () => {
    const { f, fails } = setup();
    const [t] = f.run('windowType.create', { template: 'okno-2k' });
    const p = { kind: 'panel', op: 'turn' };
    const split = (extra: object) => ({ kind: 'split', dir: 'cols', children: [p, p], ...extra });
    const grid = (g: object) => fails('windowType.setGrid', { typeId: t, grid: g });
    expect(grid(split({ sizes: ['600', null] }))).toContain('nezáporná čísla');
    expect(grid(split({ sizes: [-600, null] }))).toContain('nezáporná čísla');
    expect(grid(split({ sizes: [600, null], bar: -5 }))).toContain('nezáporná čísla');
    expect(grid({ ...p, hinge: 'top' })).toContain('závěsy');
    expect(grid({ ...p, fill: 'papír' })).toContain('výplň');
    expect(grid(split({ sizes: [600, null], bar: 0 }))).toBeNull();
    const props = (v: object) => fails('windowType.update', { typeId: t, props: v });
    expect(props({ glazing: 3 })).not.toBeNull();
    expect(props({ barvaKliky: 'x' })).not.toBeNull();
    expect(props({ glazing: 'trojsklo' })).toBeNull();
    expect(f.model.windowTypes[t as string]?.props.glazing).toBe('trojsklo');
  });

  it('fronta 16-3: převzít členění od typu s rámem širším než otvor příkaz odmítne', () => {
    const { f, fails } = setup();
    const [wide] = f.run('windowType.create', { template: 'okno-2k' });
    const [narrow] = f.run('windowType.create', { template: 'okno-1k' });
    f.run('windowType.update', { typeId: wide, frame: { width: 300 } });
    f.run('windowType.update', { typeId: narrow, width: 500 });
    const before = f.model;
    expect(fails('windowType.copyGrid', { typeId: narrow, fromTypeId: wide })).toContain('širší než otvor');
    expect(f.model).toBe(before);
    expect(fails('windowType.copyGrid', { typeId: wide, fromTypeId: narrow })).toBeNull();
  });
});
