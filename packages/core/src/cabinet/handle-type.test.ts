// Úchytky z modelu (navrh-jednotny-predmet J5, docs/STAV-predmet.md akceptační list J5): úchytka čela je typ
// předmětu šablony madlo / knoflík / lišta; stejné madlo = jeden typ, jiné madlo = jiný typ s vlastním řádkem.
import { describe, expect, it } from 'vitest';
import { project, pack, errors } from '../clipboard/testing.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetFittings, cabinetHandles } from './handles.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-jednotny-predmet J5';
type F = ReturnType<typeof fixture>;
const handleRows = (f: F, c: Cabinet) =>
  cabinetFittings(c, f.model)
    .filter((r) => ['bar', 'knob', 'edge', 'push'].includes(r.kind))
    .map((r) => `${r.name} × ${r.count}`);

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1200,
    height: 800,
    depth: 560,
  });
  const cid = id as string;
  f.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols', count: 3 });
  for (const path of [[0], [1], [2]]) f.run('cabinet.setSpace', { cabinetId: cid, path, front: 'door' });
  return { f, id: cid, c: () => f.model.cabinets[cid] as Cabinet };
}

const types = (f: F) => Object.values(f.model.itemTypes).filter((t) => t.mark.startsWith('UCH'));

describe(`${P}: úchytka čela = typ předmětu`, () => {
  it(`${P} / 3: madlo 160 na dvou přihrádkách = jeden typ UCH1; madlo 320 = UCH2 s vlastním řádkem kování`, () => {
    const { f, id, c } = cab();
    const bar = (length: number) => ({ template: 'handleBar', params: { length } });
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], handle: bar(160) });
    f.run('cabinet.setSpace', { cabinetId: id, path: [1], handle: bar(160) });
    f.run('cabinet.setSpace', { cabinetId: id, path: [2], handle: bar(320) });
    expect(types(f).map((t) => [t.mark, t.name])).toEqual([
      ['UCH1', 'Madlo rozteč 160 mm'],
      ['UCH2', 'Madlo rozteč 320 mm'],
    ]);
    expect(handleRows(f, c())).toEqual(['Madlo rozteč 160 mm × 2', 'Madlo rozteč 320 mm × 1']);
    // Bod 2: knoflík a lišta mají stejné texty jako dřív.
    f.run('cabinet.setSpace', { cabinetId: id, path: [1], handle: { template: 'handleKnob' } });
    f.run('cabinet.setSpace', { cabinetId: id, path: [2], handle: { template: 'handleEdge' } });
    expect(handleRows(f, c())).toEqual([
      'Madlo rozteč 160 mm × 1',
      'Knoflík Ø 30 mm × 1',
      expect.stringMatching(/^Úchytková lišta \d+ mm × 1$/),
    ]);
  });

  it(`${P} / 4, 5: kopie typu „Madlo nerez“ 192 má vlastní řádek; úprava typu změní všechna jeho madla`, () => {
    const { f, id, c } = cab();
    const bar = { template: 'handleBar', params: { length: 160 } };
    for (const path of [[0], [1], [2]]) f.run('cabinet.setSpace', { cabinetId: id, path, handle: bar });
    const u1 = types(f)[0]?.id as Id;
    const [copy] = f.run('itemType.duplicate', { typeId: u1, name: 'Madlo nerez' });
    f.run('itemType.update', { typeId: copy, params: { length: 192 } });
    f.run('cabinet.setSpace', { cabinetId: id, path: [2], handle: { typeId: copy } });
    expect(handleRows(f, c())).toEqual(['Madlo rozteč 160 mm × 2', 'Madlo nerez × 1']);
    const long = (h: { box: { dz: number } | null }) => h.box?.dz ?? 0;
    const before = cabinetHandles(c(), f.model).map(long);
    f.run('itemType.update', { typeId: u1, params: { length: 256 } });
    const after = cabinetHandles(c(), f.model).map(long);
    expect(after[0]! - before[0]!).toBe(96);
    expect(after[1]! - before[1]!).toBe(96);
    expect(after[2]).toBe(before[2]);
  });

  it(`${P} / 6: tlačný otvírač = bez typu, bez tělesa, řádek „Tlačný otvírač“`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], handle: { template: 'push' } });
    const root = c().spaces;
    expect(root?.kind === 'split' && root.children[0]).toMatchObject({ handle: {} });
    expect(types(f)).toEqual([]);
    expect(cabinetSolids(f.model, c()).some((s) => s.boardId.startsWith('handle:'))).toBe(false);
    expect(handleRows(f, c())).toEqual(['Tlačný otvírač × 1']);
  });

  it(`${P} / 7: použitý typ úchytky nejde smazat; item.place úchytky je chyba s radou`, () => {
    const { f, id } = cab();
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], handle: { template: 'handleKnob' } });
    const u1 = types(f)[0]?.id as Id;
    const del = f.editor.execute('itemType.delete', { typeId: u1 });
    expect(del.ok || del.error.message).toContain('úchytka čel 1 skříní');
    const place = f.editor.execute('item.place', {
      storeyId: f.storeyId,
      template: 'handleBar',
      point: vec(3000, 0),
    });
    expect(place.ok || place.error.message).toContain('cabinet.setSpace');
    const tpls = f.editor.query('item.templates', {});
    const fronts = tpls.ok ? (tpls.data as { front?: boolean }[]).filter((t) => t.front) : [];
    expect(fronts).toHaveLength(3);
  });

  it(`${P} / 8: kopie skříně do jiného projektu nese typ úchytky; cabinet.parts vrací typeId`, () => {
    const a = project(1);
    const [cid] = a.run('cabinet.create', {
      storeyId: a.storeyId,
      point: vec(0, 0),
      width: 600,
      height: 800,
      depth: 560,
    });
    a.run('cabinet.setSpace', { cabinetId: cid, path: [], front: 'door', handle: { template: 'handleBar' } });
    const b = project(2);
    const [copy] = b.run('clipboard.paste', { package: pack(a, { ids: [cid] }), storeyId: b.storeyId });
    const c = b.model.cabinets[copy as Id] as Cabinet;
    const root = c.spaces;
    const typeId = root?.kind === 'panel' ? root.handle?.typeId : undefined;
    expect(b.model.itemTypes[typeId as Id]?.name).toBe('Madlo rozteč 160 mm');
    expect(errors(b.model)).toEqual([]);
    const [parts] = b.query<{ handles: { typeId: string | null }[] }[]>('cabinet.parts', { cabinetId: copy });
    expect(parts?.handles.map((h) => h.typeId)).toEqual([typeId]);
  });
});
