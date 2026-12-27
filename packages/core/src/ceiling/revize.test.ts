// Nálezy kontroly rozdílu podhledů (2026-12-26): svislý posun drží meze výšky a jde s deskou, prázdný posun není
// krok Zpět, díly stropu platí i na podhledu v části místnosti.
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../covering/surfaces.ts';
import { box, flat } from './testing.ts';

const P = 'navrh-podhledy P1, revize';

describe(P, () => {
  it(`${P}: svislý posun mění výšku jen v mezích místnosti`, () => {
    const { f, add, ceiling } = flat();
    const id = add({ clearHeight: 2650 });
    f.run('selection.move', { ceilingIds: [id], vector: { x: 0, y: 0, z: -100 } });
    expect(ceiling(id).bottom).toBe(2550);
    const r = f.editor.execute('selection.move', { ceilingIds: [id], vector: { x: 0, y: 0, z: 500 } });
    expect(r.ok ? '' : r.error.message).toContain('Hodnota jde od');
    expect(ceiling(id).bottom).toBe(2550);
  });

  it(`${P}: podhled pod stropem jde svisle s deskou, která se posouvá s ním`, () => {
    const { f, add, ceiling, slabId } = flat();
    const id = add({ drop: 150 });
    f.run('selection.move', { ceilingIds: [id], slabIds: [slabId], vector: { x: 0, y: 0, z: 100 } });
    expect(ceiling(id).bottom).toBe(2750);
  });

  it(`${P}: vodorovný posun podhledu přes místnost program ohlásí a nic nezmění`, () => {
    const { f, add } = flat();
    const id = add();
    const before = f.model;
    const r = f.editor.execute('selection.move', { ceilingIds: [id], vector: { x: 500, y: 0, z: 0 } });
    expect(r.ok ? 'prošlo' : r.error.message).toContain('Podhled drží obrys místnosti');
    expect(f.model).toBe(before);
  });

  it(`${P}: rozdělený strop dělí i podhled v části místnosti, výměry dílů sedí`, () => {
    const { f, add, room, roomId } = flat();
    f.run('covering.assign', { roomId, place: 'ceiling', typeId: 'cov-paint-white' });
    f.run('covering.divide', { roomId, surface: 'ceiling', zone: 0, dir: 'v', d: 2000, from: 'start' });
    const areas = () =>
      roomSurfaces(f.model, room())
        .filter((s) => s.place === 'ceiling')
        .reduce<Record<string, number>>((a, s) => {
          const k = s.region ?? 'zbytek';
          return { ...a, [k]: Math.round((a[k] ?? 0) + s.area) };
        }, {});
    const before = areas();
    expect(Object.keys(before).length).toBeGreaterThan(1);
    add({ points: box(0, 0, 3000, 5000), clearHeight: 2500 });
    expect(areas()).toEqual(before);
    const ids = roomSurfaces(f.model, room()).map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
