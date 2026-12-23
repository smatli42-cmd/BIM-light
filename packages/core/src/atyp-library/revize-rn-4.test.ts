// Vlastní kóty při aktualizaci z knihovny (revize 2026-12-24 RN-95, RN-96).
import { describe, expect, it } from 'vitest';
import { box, lib, project, save, type Id } from './revize-testing.ts';

describe('revize 2026-12-24 – kóty a Moje atypy', () => {
  it('STAV-nabytek A5b: kóta k dílci, který v nové verzi není, se nechytí na jiný dílec', async () => {
    const a = project(0);
    const store = lib();
    const id = box(a, 0);
    const role = { role: 'panel', orientation: 'flat', x: 0, y: 0, length: 300, width: 300 };
    const [low = ''] = a.run('cabinet.addBoard', { cabinetId: id, ...role, z: 300, name: 'Dolní' });
    const v1 = await save(a, store, id, 'S');
    // Verze 2: jiný dílec dostane stejné číslo.
    const b = project(1);
    const [src] = b.run('atypLibrary.place', { entry: v1, storeyId: b.storeyId, point: { x: 0, y: 0 } });
    b.run('cabinet.deleteBoards', { cabinetId: src, boardIds: [low] });
    const [up] = b.run('cabinet.addBoard', { cabinetId: src, ...role, z: 600, name: 'Horní' });
    expect(up).toBe(low);
    const v2 = await save(b, store, src as Id, 'S', String(v1.id));
    a.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [
        { x: 0, y: 0 },
        { x: 0, y: 300 },
      ],
      anchors: [null, { board: low, edge: 'z0' }],
      offset: -100,
    });
    a.run('atypLibrary.update', { id, entry: v2 });
    const [d] = a.model.cabinets[id]!.dims!;
    expect([d!.points[1]!.y, d!.anchors?.some(Boolean) ?? false]).toEqual([300, false]);
  });
  it('STAV-nabytek A5b: kóta přidaná v projektu nezmizí, když má nová verze jinou se stejným číslem', async () => {
    const a = project(0);
    const store = lib();
    const ids = [box(a, 0), box(a, 600)];
    const [aid] = a.run('assembly.create', { memberIds: ids, name: 'L' });
    const v1 = await save(a, store, aid!, 'L');
    const b = project(1);
    b.run('atypLibrary.place', { entry: v1, storeyId: b.storeyId, point: { x: 0, y: 0 } });
    const src = Object.keys(b.model.furnitureAssemblies)[0]!;
    const dim = (x: number) => ({
      view: 'front',
      points: [
        { x: 0, y: 970 },
        { x, y: 970 },
      ],
      offset: -200,
    });
    b.run('assembly.addDim', { assemblyId: src, ...dim(1200) });
    const v2 = await save(b, store, src, 'L', String(v1.id));
    a.run('assembly.addDim', { assemblyId: aid, ...dim(600) });
    a.run('atypLibrary.update', { id: aid, entry: v2 });
    const dims = a.model.furnitureAssemblies[aid!]!.dims!;
    expect(dims.map((d) => d.points[1]!.x).sort((x, y) => x - y)).toEqual([600, 1200]);
    expect(new Set(dims.map((d) => d.id)).size).toBe(2);
    a.run('atypLibrary.update', { id: aid, entry: v2 });
    expect(a.model.furnitureAssemblies[aid!]!.dims).toHaveLength(2);
  });
});
