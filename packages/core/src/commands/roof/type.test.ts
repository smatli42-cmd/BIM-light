import { describe, expect, it } from 'vitest';
import { roofLayers } from '../../roof/queries.ts';
import { roofGeometry } from '../../roof/planes.ts';
import type { Roof } from '../../roof/types.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';

const r1 = (f: Fixture) => Object.values(f.model.roofTypes).find((t) => t.mark === 'R1')!.id;
const layers = (f: Fixture, id: string) => f.model.compositions[f.model.roofTypes[id]!.compositionId]!.layers;
const thick = (f: Fixture, id: string) => layers(f, id).map((l) => l.thickness);
const tryRun = (f: Fixture, name: string, params: unknown) => f.editor.execute(name, params);

function withRoof(f: Fixture, typeId: string): string {
  const [id] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId,
    rect: { a: { x: 0, y: 0 }, b: { x: 6000, y: 4000 } },
    shape: 'gable',
    slope: 35,
    refOffset: 3000,
  });
  return id as string;
}

describe('hlášení uživatele 2026-11-28 / střechy v editoru typů: příkazy roofType.*', () => {
  it('editor typů střech: vrstvy odspodu – tloušťka, přidat navrch, přesun, smazání; ref. rovina stojí', () => {
    const f = fixture();
    const t = r1(f);
    const roof = withRoof(f, t);
    const ref = roofGeometry(f.model, f.model.elements[roof] as Roof).refZ;
    expect(thick(f, t)).toEqual([13, 1, 200, 1, 40, 40, 30]);
    f.run('roofType.updateLayer', { typeId: t, layerIndex: 2, thickness: 240 });
    expect(roofLayers(f.model, f.model.elements[roof] as Roof)[2]?.thickness).toBe(240);
    expect(roofGeometry(f.model, f.model.elements[roof] as Roof).refZ).toBe(ref);
    const wood = layers(f, t)[4]!.materialId;
    f.run('roofType.addLayer', { typeId: t, layer: { materialId: wood, thickness: 20, function: 'finish' } });
    expect(thick(f, t).at(-1)).toBe(20);
    f.run('roofType.moveLayer', { typeId: t, from: 7, to: 0 });
    expect(thick(f, t)[0]).toBe(20);
    f.run('roofType.removeLayer', { typeId: t, layerIndex: 0 });
    expect(thick(f, t)).toEqual([13, 1, 240, 1, 40, 40, 30]);
    f.editor.undo();
    expect(thick(f, t)[0]).toBe(20);
  });

  it('editor typů střech: název, značka, skladba jen „pro střechu“; nulová tloušťka nejde', () => {
    const f = fixture();
    const t = r1(f);
    f.run('roofType.update', { typeId: t, name: 'Moje střecha', mark: 'R9' });
    expect(f.model.roofTypes[t]).toMatchObject({ name: 'Moje střecha', mark: 'R9' });
    const wallComp = Object.values(f.model.compositions).find((c) => c.use.wall && !c.use.roof)!.id;
    expect(tryRun(f, 'roofType.update', { typeId: t, compositionId: wallComp }).ok).toBe(false);
    expect(tryRun(f, 'roofType.update', { typeId: t, name: ' ' }).ok).toBe(false);
    expect(tryRun(f, 'roofType.updateLayer', { typeId: t, layerIndex: 0, thickness: 0 }).ok).toBe(false);
  });

  it('editor typů střech: Duplikovat s vlastní skladbou – úprava kopie nemění původní typ', () => {
    const f = fixture();
    const t = r1(f);
    const [own] = f.run('roofType.duplicate', { typeId: t, name: 'R1 tlustší', ownComposition: true });
    expect(f.model.roofTypes[own!]?.compositionId).not.toBe(f.model.roofTypes[t]?.compositionId);
    f.run('roofType.updateLayer', { typeId: own, layerIndex: 2, thickness: 260 });
    expect(thick(f, t)[2]).toBe(200);
    const [shared] = f.run('roofType.duplicate', { typeId: t });
    expect(f.model.roofTypes[shared!]?.compositionId).toBe(f.model.roofTypes[t]?.compositionId);
  });

  it('editor typů střech: Smazat jen nepoužitý typ; skladbu typu střechy nejde smazat ani vzít „pro střechu“', () => {
    const f = fixture();
    const t = r1(f);
    const roof = withRoof(f, t);
    expect(tryRun(f, 'roofType.delete', { typeId: t }).ok).toBe(false);
    const c = f.model.roofTypes[t]!.compositionId;
    expect(tryRun(f, 'composition.delete', { compositionId: c }).ok).toBe(false);
    expect(tryRun(f, 'composition.setUse', { compositionId: c, roof: false }).ok).toBe(false);
    f.run('selection.delete', { roofIds: [roof] });
    f.run('roofType.delete', { typeId: t });
    expect(f.model.roofTypes[t]).toBeUndefined();
  });

  it('fronta 20-2: podbití a čelní prkno bez materiálu najdou dřevo i po jeho přejmenování', () => {
    const f = fixture();
    const t = r1(f);
    const wood = Object.values(f.model.materials).find((m) => m.name === 'Dřevo')!.id;
    f.run('material.update', { materialId: wood, name: 'Smrk' });
    f.run('roofType.setOverhang', { typeId: t, eave: {} });
    f.run('roofType.setEdgeProfiles', { typeId: t, fascia: {} });
    expect(f.model.roofTypes[t]?.overhang?.eave?.materialId).toBe(wood);
    expect(f.model.roofTypes[t]?.edgeProfiles?.fascia?.materialId).toBe(wood);
  });
});
