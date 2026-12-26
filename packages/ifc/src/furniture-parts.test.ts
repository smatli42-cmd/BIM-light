// Vlastní díly nábytku v IFC (docs/STAV-tvary-3d.md D 6): podnož i podpěra jsou součást nábytku, ne samostatný
// předmět; materiál dílu má vlastní barvu a soubor je bez chyb.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { buildSample, cabinetSolids, findSample, itemSolids, sequentialIds } from '@bim-light/core';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfcReport } from './export.ts';
import { cabinetPiece } from './furniture-pieces.ts';
import { ifcReader, stepProblems, volumeOfSolids } from './testing.ts';

const P = 'STAV-tvary-3d / D 6';
let read: Awaited<ReturnType<typeof ifcReader>>;
beforeAll(async () => {
  read = await ifcReader();
});

describe(`${P}: export IFC`, () => {
  it(`${P}: stoly a police s vlastními díly = jeden IfcFurniture na kus, tvar obsahuje podnož`, () => {
    const m = buildSample(findSample('vlastni-dily')!, sequentialIds());
    const r = exportIfcReport(m);
    expect(stepProblems(r.text)).toEqual([]);
    expect(r.skipped).toEqual([]);
    const f = read(r.text);
    const written = [...f.byGlobalId(WebIFC.IFCFURNITURE)].map(([id]) => id);
    f.close();
    expect(new Set(written)).toEqual(new Set(Object.keys(m.cabinets)));
    const table = Object.values(m.cabinets).find((c) => c.mark === 'J3')!;
    const piece = cabinetPiece(m, table, new Map(), new Map());
    if (typeof piece === 'string') throw new Error(piece);
    // Deska a kovová podnož mají každá svůj vzhled; trubky jsou uzavřené sítě.
    expect(piece.piece.groups.length).toBeGreaterThanOrEqual(2);
    const meshes = piece.piece.groups.flatMap((g) => g.parts).filter((x) => 'triangles' in x);
    expect(meshes.length).toBeGreaterThanOrEqual(4);
    expect(meshes.every((x) => 'closed' in x && x.closed)).toBe(true);
  });

  it('STAV-calouneni 9: čalounění je součást kusu v IFC – uzavřené sítě s potahem, pěnou i podkladem', () => {
    const m = buildSample(findSample('calouneni')!, sequentialIds());
    const r = exportIfcReport(m);
    expect(stepProblems(r.text)).toEqual([]);
    expect(r.skipped).toEqual([]);
    const f = read(r.text);
    const written = [...f.byGlobalId(WebIFC.IFCFURNITURE)].map(([id]) => id);
    f.close();
    for (const c of Object.values(m.cabinets)) expect(written, c.mark).toContain(c.id);
    const bed = Object.values(m.cabinets).find((c) => c.mark === 'P1')!;
    const piece = cabinetPiece(m, bed, new Map(), new Map());
    if (typeof piece === 'string') throw new Error(piece);
    const meshes = piece.piece.groups.flatMap((g) => g.parts).filter((x) => 'triangles' in x);
    // Pěna, potah a knoflíky.
    expect(meshes).toHaveLength(3);
    expect(meshes.every((x) => 'closed' in x && x.closed)).toBe(true);
  });

  it('STAV-nabytek-atyp / A2 skutečný tvar tyče 1, 2: v IFC je tyč vytažený obrys profilu, jekl s dutinou', () => {
    const m = buildSample(findSample('atyp-a2')!, sequentialIds());
    expect(stepProblems(exportIfcReport(m).text)).toEqual([]);
    const c = Object.values(m.cabinets).find((x) => x.mark === 'A23')!;
    const piece = cabinetPiece(m, c, new Map(), new Map());
    if (typeof piece === 'string') throw new Error(piece);
    const steel = piece.piece.groups.find((g) => g.look.name === 'Ocel')!;
    const swept = steel.parts.flatMap((x) => ('axis' in x && x.hi - x.lo > 300 ? [x] : []));
    expect(swept).toHaveLength(5); // ovál, kruh, jekl; výsuvná lišta a vodicí tyč
    expect(swept.filter((x) => x.holes?.length === 1)).toHaveLength(1);
    expect(swept.filter((x) => (x.outer?.length ?? 0) > 12)).toHaveLength(3);
  });

  it('STAV-nabytek-atyp / skutečné tvary 1–3: v IFC mají jekl a trubka dutinu, vlysy a kování svůj objem', () => {
    const m = buildSample(findSample('tvary-profilu')!, sequentialIds());
    const text = exportIfcReport(m).text;
    expect(stepProblems(text)).toEqual([]);
    const f = read(text);
    const written = f.byGlobalId(WebIFC.IFCFURNITURE);
    for (const c of Object.values(m.cabinets)) {
      const { volume } = f.body(written.get(c.id)!.expressID);
      const want = volumeOfSolids(cabinetSolids(m, c));
      expect(Math.abs(volume / want - 1), c.mark).toBeLessThan(0.002);
    }
    f.close();
  });

  it('STAV-nabytek-atyp / panel 7: samostatné čalouněné panely jsou v IFC jako uzavřené sítě na svém místě', () => {
    const m = buildSample(findSample('calouneny-panel')!, sequentialIds());
    const r = exportIfcReport(m);
    expect(stepProblems(r.text)).toEqual([]);
    expect(r.skipped).toEqual([]);
    const f = read(r.text);
    // Panel je nábytek, rozeta (kování) příslušenství.
    const written = new Map([
      ...f.byGlobalId(WebIFC.IFCFURNITURE),
      ...f.byGlobalId(WebIFC.IFCDISCRETEACCESSORY),
    ]);
    for (const it of Object.values(m.items)) {
      const { volume } = f.body(written.get(it.id)!.expressID);
      const want = volumeOfSolids(itemSolids(m, it));
      expect(Math.abs(volume / want - 1), it.mark).toBeLessThan(0.001);
    }
    f.close();
  });

  it.each([
    ['calouneni', 'U1', 'křeslo s křídly'],
    ['a3b', 'R1', 'recepce se zaobleným čelem'],
  ])('revize 2026-12-24 / RN-99: %s %s – %s má v IFC jen uzavřené sítě a objem jako ve 3D', (key, mark) => {
    const m = buildSample(findSample(key)!, sequentialIds());
    const c = Object.values(m.cabinets).find((x) => x.mark === mark)!;
    const piece = cabinetPiece(m, c, new Map(), new Map());
    if (typeof piece === 'string') throw new Error(piece);
    const meshes = piece.piece.groups.flatMap((g) => g.parts).filter((x) => 'triangles' in x);
    expect(meshes.length).toBeGreaterThan(0);
    expect(meshes.every((x) => 'closed' in x && x.closed)).toBe(true);
    const f = read(exportIfcReport(m).text);
    const { volume } = f.body(f.byGlobalId(WebIFC.IFCFURNITURE).get(c.id)!.expressID);
    f.close();
    const want = volumeOfSolids(cabinetSolids(m, c));
    expect(Math.abs(volume / want - 1)).toBeLessThan(0.001);
  });

  it('kontrola-menu 5 / doplňky na bok: háčky na boku skříně jsou v IFC součást kusu', () => {
    const f = fixture();
    const size = { width: 800, height: 2000, depth: 600 };
    const [id] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...size }) as [
      string,
    ];
    const parts = () => {
      const got = cabinetPiece(f.model, f.model.cabinets[id]!, new Map(), new Map());
      if (typeof got === 'string') throw new Error(got);
      return got.piece.groups.flatMap((g) => g.parts).length;
    };
    const before = parts();
    const host = f.model.cabinets[id]!.boards.find((b) => b.gen === 'side-r')!.id;
    f.run('cabinet.addFitting', { cabinetId: id, kind: 'hook', host, side: 'right', count: 3 });
    expect(parts() - before).toBeGreaterThanOrEqual(3);
    expect(stepProblems(exportIfcReport(f.model).text)).toEqual([]);
  });
});
