// Grafika na dílcích v IFC (navrh-atyp-nabytek-2 3.12, atyp A6): anotace u svého kusu, barvy, obrázek PNG a vlastnosti.
import { beforeAll, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { LOGO_SVG, pngData } from '../../core/src/asset/testing.ts';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

const A6 = 'navrh-atyp-nabytek-2 3.12 / A6';
let read: Awaited<ReturnType<typeof ifcReader>>;
beforeAll(async () => {
  read = await ifcReader();
});

function scene() {
  const f = fixture();
  const id = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: { x: 0, y: 0 }, width: 900, height: 900, depth: 500, doors: 1 },
  })[0] as string;
  const host = f.model.cabinets[id]?.boards.find((b) => b.role === 'door')?.id;
  const asset = (name: string, data: string) => {
    const r = f.editor.execute('asset.add', { name, data });
    return r.ok ? r.output?.['assetId'] : undefined;
  };
  const add = (p: object) => f.run('cabinet.addGraphic', { cabinetId: id, host, ...p });
  return { f, id, host, asset, add };
}

it(`${A6}: každá grafika = IfcAnnotation přiřazená ke kusu, tvar kusu se nemění`, () => {
  const { f, id, asset, add } = scene();
  const plain = exportIfcReport(f.model);
  add({ assetId: asset('logo.svg', LOGO_SVG), width: 600 });
  add({ text: 'BAR', technique: 'lettering', height: 60, top: 40 });
  const r = exportIfcReport(f.model);
  expect(stepProblems(r.text)).toEqual([]);
  expect(r.skipped).toEqual([]);
  expect(r.written).toBe(plain.written);
  const file = read(r.text);
  const notes = [...file.byGlobalId(WebIFC.IFCANNOTATION)];
  const pieces = [...file.byGlobalId(WebIFC.IFCFURNITURE)].map(([k]) => k);
  file.close();
  expect(notes).toHaveLength(2);
  expect(pieces).toEqual([id]);
  expect(r.text.match(/IFCRELASSIGNSTOPRODUCT/g)).toHaveLength(1);
  expect(r.text).toContain("'BIMlight_Graphic'");
  expect(r.text).toContain("IFCLABEL('potisk')");
  const bodies = (t: string) => t.match(/IFCEXTRUDEDAREASOLID/g)?.length;
  expect(bodies(r.text)).toBe(bodies(plain.text));
});

it(`${A6}: PNG je v souboru jednou jako IfcBlobTexture se souřadnicemi obrázku`, () => {
  const { f, asset, add } = scene();
  const png = asset('foto.png', pngData(30, 10));
  add({ assetId: png, width: 300, top: 50 });
  add({ assetId: png, width: 200, bottom: 50 });
  const { text } = exportIfcReport(f.model);
  expect(stepProblems(text)).toEqual([]);
  expect(text.match(/=IFCBLOBTEXTURE\([^\n]*'PNG',"089504E47/g)).toHaveLength(1);
  expect(text.match(/IFCINDEXEDTRIANGLETEXTUREMAP/g)).toHaveLength(2);
});

it(`${A6}: poškozený soubor export nezastaví, v IFC je rámeček s křížkem`, () => {
  const { f, asset, add } = scene();
  const png = String(asset('foto.png', pngData(30, 10)));
  add({ assetId: png, width: 300 });
  const { text, skipped } = exportIfcReport({ ...f.model, assets: {} });
  expect(stepProblems(text)).toEqual([]);
  expect(skipped).toEqual([]);
  expect(text.match(/=IFCANNOTATION/g)).toHaveLength(1);
});
