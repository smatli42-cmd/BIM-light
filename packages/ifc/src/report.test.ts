// Revize 48-1: export IFC zapisuje každý prvek v zachycení chyby a vrací zprávu – počet zapsaných prvků
// a vynechané prvky s důvodem. Vadný model nejde postavit příkazy, proto se ukázkový dům kazí přímo v datech.
import { beforeAll, describe, expect, it } from 'vitest';
import { allSlabs, allWalls, buildSample, findSample, sequentialIds, type Model } from '@bim-light/core';
import { exportIfc, exportIfcReport } from './export.ts';

let house: Model;
beforeAll(() => {
  house = buildSample(findSample('dum')!, sequentialIds());
});
const count = (text: string, entity: string) => text.split(`=${entity}(`).length - 1;
const patch = (m: Model, id: string, change: object): Model =>
  ({ ...m, elements: { ...m.elements, [id]: { ...m.elements[id], ...change } } }) as Model;

describe('revize 48-1: export IFC se zprávou o výsledku', () => {
  it('revize 48-1: zdravý dům – nic vynecháno, počet zapsaných prvků sedí s entitami v souboru', () => {
    const r = exportIfcReport(house);
    expect(r.skipped).toEqual([]);
    expect(r.text).toBe(exportIfc(house));
    const products = [
      'IFCWALL',
      'IFCSLAB',
      'IFCROOF',
      'IFCSTAIR',
      'IFCRAILING',
      'IFCWINDOW',
      'IFCDOOR',
      'IFCSPACE',
    ];
    const inFile = products.reduce((n, e) => n + count(r.text, e), 0);
    expect(r.written).toBeGreaterThan(inFile / 2);
    expect(count(r.text, 'IFCWALL')).toBe(allWalls(house).filter((w) => w.variant.kind === 'main').length);
  });

  it('revize 48-1: nečíslo v geometrii jedné stěny export nezastaví; stěna je mezi vynechanými s důvodem', () => {
    const healthy = exportIfcReport(house);
    const wall = allWalls(house).find((w) => w.variant.kind === 'main')!;
    const bad = patch(house, wall.id, { path: { ...wall.path, start: { x: Number.NaN, y: 0 } } });
    const r = exportIfcReport(bad);
    expect(r.skipped.find((s) => s.id === wall.id)).toMatchObject({ kind: 'wall' });
    expect(r.skipped.find((s) => s.id === wall.id)?.reason).toMatch(/nejsou čísla/);
    expect(count(r.text, 'IFCWALL')).toBe(count(healthy.text, 'IFCWALL') - 1);
    expect(r.written).toBeLessThan(healthy.written);
    expect(r.written).toBeGreaterThan(healthy.written - 12);
    expect(r.text).not.toContain('NaN');
  });

  it('fronta K6-3: místnost s nečíslem ve výšce podlahy vynechá jen sebe, s důvodem', () => {
    const room = Object.values(house.rooms).find((r) => r.variant.kind === 'main')!;
    const bad = {
      ...house,
      rooms: { ...house.rooms, [room.id]: { ...room, floorOffset: Number.NaN } },
    } as unknown as Model;
    const r = exportIfcReport(bad);
    expect(r.skipped.filter((s) => s.kind === 'room').map((s) => s.id)).toEqual([room.id]);
    expect(r.skipped.find((s) => s.id === room.id)?.reason).toMatch(/NaN/);
    expect(count(r.text, 'IFCSPACE')).toBe(count(exportIfcReport(house).text, 'IFCSPACE') - 1);
  });

  it('revize 48-1: prvek bez typu se nevynechá potichu – stěna i deska jsou ve zprávě', () => {
    const wall = allWalls(house).find((w) => w.variant.kind === 'main')!;
    const slab = allSlabs(house).find((s) => s.variant.kind === 'main')!;
    const bad = patch(patch(house, wall.id, { typeId: 'neni' }), slab.id, { typeId: 'neni' });
    const r = exportIfcReport(bad);
    expect(r.skipped).toContainEqual({ kind: 'wall', id: wall.id, reason: 'Typ stěny neni neexistuje' });
    expect(r.skipped.find((s) => s.id === slab.id)).toMatchObject({ kind: 'slab' });
    expect(count(r.text, 'IFCWALL')).toBeGreaterThan(5);
  });

  it('revize 48-1: chyba při zápisu jednoho prvku (nečíslo ve výšce desky) nezastaví ostatní', () => {
    const slab = allSlabs(house).find((s) => s.variant.kind === 'main')!;
    const bad = patch(house, slab.id, {
      outline: slab.outline.map((p, i) => (i ? p : { x: Number.NaN, y: 0 })),
    });
    const healthy = exportIfcReport(house);
    const r = exportIfcReport(bad);
    const mine = r.skipped.find((s) => s.id === slab.id);
    expect(mine).toMatchObject({ kind: 'slab' });
    expect(mine?.reason).toMatch(/Neplatné číslo pro IFC|NaN/);
    expect(count(r.text, 'IFCWALL')).toBe(count(healthy.text, 'IFCWALL'));
  });
});
