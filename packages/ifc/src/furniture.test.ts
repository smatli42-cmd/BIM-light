// Etapa T6 (docs/navrh-3d-tvary.md 5.4): předměty a nábytek v IFC, ověřeno čtením zpět knihovnou web-ifc.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fixture } from '../../core/src/testing/fixture.ts';
import { loadTestKernel } from '../../core/src/testing/solid-kernel.ts';
import {
  assemblyPickIds,
  buildSample,
  cabinetHandles,
  cabinetSolids,
  cabinetTypeKeys,
  findSample,
  itemSolids,
  sequentialIds,
  typeIfcClass,
  worktopSolids,
  worktopsOfAssembly,
  type Model,
} from '@bim-light/core';
import { exportIfcReport } from './export.ts';
import { predefinedOf } from './ifc-enums.ts';
import { boxOf, ifcReader, stepProblems, volumeOfSolids, type Box } from './testing.ts';

const T = 'navrh-3d-tvary T6';
let read: Awaited<ReturnType<typeof ifcReader>>;
const scene = (key: string): Model => buildSample(findSample(key)!, sequentialIds());
beforeAll(async () => {
  // Křeslo ušák: sloučené těleso, přechod po dráze a lem (STAV-tvary-3d J, P, L).
  await loadTestKernel();
  read = await ifcReader();
});
const open = (m: Model) => {
  const r = exportIfcReport(m);
  return { ...r, ...read(r.text) };
};
const CLASSES: Record<string, number> = {
  IfcFurniture: WebIFC.IFCFURNITURE,
  IfcSanitaryTerminal: WebIFC.IFCSANITARYTERMINAL,
  IfcElectricAppliance: WebIFC.IFCELECTRICAPPLIANCE,
  IfcSpaceHeater: WebIFC.IFCSPACEHEATER,
  IfcCommunicationsAppliance: WebIFC.IFCCOMMUNICATIONSAPPLIANCE,
  IfcDiscreteAccessory: WebIFC.IFCDISCRETEACCESSORY,
  IfcOutlet: WebIFC.IFCOUTLET,
  IfcValve: WebIFC.IFCVALVE,
};
const near = (a: Box, b: Box) => Math.max(...a.map((v, i) => Math.abs(v - (b[i] as number))));
const count = (text: string, entity: string) => text.split(`=${entity}(`).length - 1;

/** Největší rozdíl obálky v IFC a v modelu (mm) přes všechny předměty, skříně a desky. */
function compare(m: Model) {
  const f = open(m);
  const all = Object.values(CLASSES).flatMap((t) => [...f.byGlobalId(t)]);
  const lines = new Map(all);
  const pieces = [
    ...Object.values(m.items)
      .filter((x) => typeIfcClass(m.itemTypes[x.typeId]))
      .map((x) => ({ id: x.id, solids: itemSolids(m, x) })),
    ...Object.values(m.cabinets).map((x) => ({ id: x.id, solids: cabinetSolids(m, x) })),
    ...Object.values(m.worktops).map((x) => ({ id: x.id, solids: worktopSolids(m, x) })),
  ];
  const off = pieces.map((p) => {
    const line = lines.get(p.id);
    const b = line && f.body(line.expressID);
    const [size, own] = [volumeOfSolids(p.solids), b?.volume ?? 0];
    return { id: p.id, off: b ? near(b.box, boxOf(p.solids)) : Infinity, volume: own / size };
  });
  f.close();
  return { off, skipped: f.skipped, problems: stepProblems(f.text) };
}

describe(`${T}: předměty a nábytek v IFC`, () => {
  it.each([
    'koupelna',
    'osazeni',
    'kuchyn',
    'sestavy',
    'spotrebice',
    'sablony-tvary',
    'a3b',
    'kreslo-usak',
    'vyklopy-nohy',
  ])(
    `${T} 3: ukázka %s – obálky (0,1 mm) i objemy těles v IFC sedí s 3D modelem, soubor je platný`,
    { timeout: 60_000 },
    (key) => {
      const r = compare(scene(key));
      expect(r.off.length).toBeGreaterThan(0);
      expect(r.off.filter((x) => !(x.off < 0.1))).toEqual([]);
      expect(r.off.filter((x) => !(Math.abs(x.volume - 1) < 0.003))).toEqual([]);
      expect(r.skipped).toEqual([]);
      expect(r.problems).toEqual([]);
    },
  );

  it(`${T} 1: sanita, spotřebiče a kování mají třídu podle funkce, kus i typ nesou id z modelu`, () => {
    const m = scene('koupelna');
    const f = open(m);
    const terminals = f.byGlobalId(WebIFC.IFCSANITARYTERMINAL);
    const kinds = [...terminals.values()].map((l) => String(l.PredefinedType?.value)).sort();
    // Baterie k umyvadlu je vlastní šablona bez druhu v IFC4.
    expect(kinds).toEqual([
      'BATH',
      'TOILETPAN',
      'TOILETPAN',
      'USERDEFINED',
      'WASHHANDBASIN',
      'WASHHANDBASIN',
    ]);
    expect([...terminals.keys()].sort()).toEqual(Object.keys(m.items).sort());
    const types = f.byGlobalId(WebIFC.IFCSANITARYTERMINALTYPE);
    expect([...types.keys()].sort()).toEqual(Object.keys(m.itemTypes).sort());
    f.close();
    expect(predefinedOf('IfcDiscreteAccessory', 'CABLEARRANGER')).toBe('USERDEFINED');
    expect(predefinedOf('IfcOutlet', 'POWEROUTLET')).toBe('POWEROUTLET');
  });

  it(`${T} 1: stejné kusy sdílejí typ i geometrii (i natočené), opakovaný export dá stejný soubor`, () => {
    const f = fixture();
    const wc = (x: number, rotation: number, params = {}) =>
      f.run('item.place', {
        ...{ template: 'wc', storeyId: f.storeyId, point: { x: x + 0.37, y: 5000 / 3 }, rotation, ...params },
      })[0] as string;
    wc(0, 0);
    const one = exportIfcReport(f.model).text;
    for (let i = 1; i < 10; i++) wc(i * 1000, i * 37);
    const ten = exportIfcReport(f.model).text;
    expect(count(ten, 'IFCSANITARYTERMINAL')).toBe(10);
    expect(count(ten, 'IFCSANITARYTERMINALTYPE')).toBe(1);
    expect(count(ten, 'IFCREPRESENTATIONMAP')).toBe(1);
    expect(count(ten, 'IFCTRIANGULATEDFACESET')).toBe(count(one, 'IFCTRIANGULATEDFACESET'));
    expect(ten.length - one.length).toBeLessThan(20_000);
    expect(exportIfcReport(f.model).text).toBe(ten);
    const r = compare(f.model);
    expect(r.off.filter((x) => !(x.off < 0.1))).toEqual([]);
  });

  it(`${T} 1: kus s jinými mírami je téhož typu, ale má vlastní tvar; zrcadlený také`, () => {
    const f = fixture();
    const at = (x: number) => ({ template: 'cornerSofa', storeyId: f.storeyId, point: { x, y: 0 } });
    f.run('item.place', at(0));
    const [b] = f.run('item.place', at(4000));
    const [c] = f.run('item.place', at(8000));
    f.run('item.update', { itemId: b, mirrored: true });
    f.run('item.update', { itemId: c, params: { width: 2800 } });
    const text = exportIfcReport(f.model).text;
    expect(count(text, 'IFCFURNITURETYPE')).toBe(1);
    expect(count(text, 'IFCREPRESENTATIONMAP')).toBe(3);
    const r = compare(f.model);
    expect(r.off.filter((x) => !(x.off < 0.1) || !(Math.abs(x.volume - 1) < 0.003))).toEqual([]);
  });

  it(`${T} 2: sestava = IfcElementAssembly se skříněmi, společnými díly a deskou; v podlaží je jen celek`, () => {
    const m = scene('sestavy');
    const f = open(m);
    const main = Object.values(m.furnitureAssemblies);
    expect(main.length).toBeGreaterThan(0);
    const assemblies = f.byGlobalId(WebIFC.IFCELEMENTASSEMBLY);
    const furniture = new Map(
      f.lines(WebIFC.IFCFURNITURE).map((l) => [l.expressID, String(l.GlobalId?.value)]),
    );
    const refs = (v: unknown) => (v as { value: number }[]).map((x) => x.value);
    const parts = new Map(
      f.lines(WebIFC.IFCRELAGGREGATES).map((l) => [l.RelatingObject?.value, refs(l.RelatedObjects)]),
    );
    const contained = new Set(
      f.lines(WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE).flatMap((l) => refs(l.RelatedElements)),
    );
    for (const a of main) {
      const line = assemblies.get(a.id);
      const own = (parts.get(line?.expressID) ?? []) as number[];
      const want = [...assemblyPickIds(m, a), ...worktopsOfAssembly(m, a).map((w) => w.id)];
      expect(own.map((id) => furniture.get(id)).sort()).toEqual(want.sort());
      expect(contained.has(line?.expressID as number)).toBe(true);
      expect(own.some((id) => contained.has(id))).toBe(false);
      expect(line?.Tag?.value).toBe(a.mark);
    }
    f.close();
  });

  it(`${T} 2: stejné skříně sdílejí typ (označení po druzích), jiná má vlastní`, () => {
    const m = scene('kuchyn');
    const text = exportIfcReport(m).text;
    const kinds = new Set(cabinetTypeKeys(m).values()).size;
    // Navíc typ pracovní desky; dřez je IfcSanitaryTerminal.
    expect(kinds).toBeLessThan(Object.keys(m.cabinets).length);
    expect(count(text, 'IFCFURNITURETYPE')).toBe(kinds + 1);
  });

  it(`${T} 3: deska s výřezy je jeden vytažený obrys s otvory, dílce skříní kvádry, sanita síť`, () => {
    const m = scene('kuchyn');
    const f = open(m);
    const voids = f.lines(WebIFC.IFCARBITRARYPROFILEDEFWITHVOIDS);
    // Dřez, baterie a tvar z 2D kresby.
    expect(
      voids.reduce((n, v) => n + (v.InnerCurves as unknown as unknown[]).length, 0),
    ).toBeGreaterThanOrEqual(3);
    expect(f.lines(WebIFC.IFCRECTANGLEPROFILEDEF).length).toBeGreaterThan(20);
    // Sítí jsou jen kulaté části úchytek (tyč a dvě nožky), žádný dílec ani deska.
    const handles = Object.values(m.cabinets).reduce((n, c) => n + cabinetHandles(c, m).length, 0);
    expect(f.lines(WebIFC.IFCTRIANGULATEDFACESET).length).toBeLessThanOrEqual(3 * handles);
    f.close();
  });

  it(`${T} 3: barvy a materiály po dílech – umyvadlo má keramiku i chrom`, () => {
    const m = scene('koupelna');
    const f = open(m);
    const basin = Object.values(m.items).find((x) => {
      const src = m.itemTypes[x.typeId]?.source;
      return src && 'template' in src && src.template === 'washbasin';
    })!;
    const mats = Object.values(m.itemTypes[basin.typeId]!.materials).flatMap((id) =>
      id ? [m.materials[id]!] : [],
    );
    const line = f.byGlobalId(WebIFC.IFCSANITARYTERMINAL).get(basin.id)!;
    const rgb = (hex: string) =>
      [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(2)).join();
    const want = [...new Set(mats.map((x) => `${rgb(x.color)},1.00`))].sort();
    expect(want.length).toBeGreaterThan(1);
    expect(f.body(line.expressID).colors.sort()).toEqual(want);
    const rel = f
      .lines(WebIFC.IFCRELASSOCIATESMATERIAL)
      .find((l) =>
        (l.RelatedObjects as unknown as { value: number }[]).some((o) => o.value === line.expressID),
      );
    const set = f
      .lines(WebIFC.IFCMATERIALCONSTITUENTSET)
      .find((l) => l.expressID === rel?.RelatingMaterial?.value);
    expect(set?.MaterialConstituents).toHaveLength(new Set(mats.map((x) => x.id)).size);
    f.close();
  });

  it(`${T} 4: podlaží, skupina, stav a označení kusu i skříně se přenesou`, () => {
    const f = fixture();
    const [upper] = f.run('storey.insert', { storeyId: f.storeyId, where: 'above', height: 3000 });
    const [chair] = f.run('item.place', { template: 'chair', storeyId: upper, point: { x: 0, y: 0 } });
    const [cab] = f.run('cabinet.create', {
      ...{ storeyId: upper, point: { x: 3000, y: 0 }, width: 600, height: 870, depth: 560, plinth: 100 },
    });
    f.run('furniture.setMark', { elementId: chair, mark: 'N77' });
    f.run('group.create', { memberIds: [chair, cab], name: 'Kout' });
    // Stav kusu nábytku zatím nemá příkaz, proto přímo v datech.
    const gone = <X extends object>(rec: Record<string, X>, id: string) => ({
      ...rec,
      [id]: { ...rec[id], status: 'demolished' } as unknown as X,
    });
    const model = {
      ...f.model,
      items: gone(f.model.items, chair as string),
      cabinets: gone(f.model.cabinets, cab as string),
    };
    const r = open(model);
    const furniture = r.byGlobalId(WebIFC.IFCFURNITURE);
    const [a, b] = [furniture.get(chair as string)!, furniture.get(cab as string)!];
    expect(a.Tag?.value).toBe('N77');
    expect(b.Tag?.value).toBe(f.model.cabinets[cab as string]?.mark);
    const refs = (v: unknown) => (v as { value: number }[]).map((x) => x.value);
    const storey = r.byGlobalId(WebIFC.IFCBUILDINGSTOREY).get(upper as string)!;
    const inside = r
      .lines(WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE)
      .find((l) => l.RelatingStructure?.value === storey.expressID);
    expect(refs(inside?.RelatedElements).sort()).toEqual([a.expressID, b.expressID].sort());
    const group = r.lines(WebIFC.IFCRELASSIGNSTOGROUP).flatMap((l) => refs(l.RelatedObjects));
    expect(group.sort()).toEqual([a.expressID, b.expressID].sort());
    expect(r.text.split("IFCLABEL('DEMOLISH')").length - 1).toBe(2);
    expect(r.body(a.expressID).box[2]).toBeCloseTo(f.model.storeys[upper as string]!.elevation, 1);
    r.close();
  });

  it('navrh-zarizovaci-predmety 6: sprcha je IfcSanitaryTerminal SHOWER, bidet BIDET, vana BATH, baterie IfcValve FAUCET i s typem', () => {
    const f = fixture();
    const templates = ['shower', 'showerTray', 'showerScreen', 'tapWall', 'tapConcealed'];
    templates.push('bidetWall', 'washbasinDouble', 'bathtubFree', 'bathtubCorner', 'slopSink');
    templates.forEach((template, i) =>
      f.run('item.place', { template, storeyId: f.storeyId, point: { x: i * 2000, y: 0 } }),
    );
    const r = open(f.model);
    const kinds = (cls: number) =>
      [...r.byGlobalId(cls).values()].map((l) => String(l.PredefinedType?.value)).sort();
    expect(kinds(WebIFC.IFCSANITARYTERMINAL)).toEqual([
      ...['BATH', 'BATH', 'BIDET', 'SHOWER', 'SHOWER', 'SINK', 'USERDEFINED', 'WASHHANDBASIN'],
    ]);
    expect(kinds(WebIFC.IFCVALVE)).toEqual(['FAUCET', 'FAUCET']);
    expect(kinds(WebIFC.IFCVALVETYPE)).toEqual(['FAUCET', 'FAUCET']);
    expect(r.skipped).toEqual([]);
    expect(stepProblems(r.text)).toEqual([]);
    r.close();
    expect(compare(f.model).off.filter((x) => !(x.off < 0.1))).toEqual([]);
  });

  it(`${T} 5: zpráva počítá předměty; doplňky a štafáž vyjmenuje zvlášť, kus bez typu jako vynechaný`, () => {
    const f = fixture();
    const at = (x: number) => ({ storeyId: f.storeyId, point: { x, y: 0 } });
    const [chair] = f.run('item.place', { template: 'chair', ...at(0) });
    const [plant] = f.run('item.place', { template: 'nightstand', ...at(2000) });
    const base = exportIfcReport(f.model);
    f.run('itemType.update', { typeId: f.model.items[plant as string]!.typeId, function: 'accessory' });
    const r = exportIfcReport(f.model);
    expect(r.written).toBe(base.written - 1);
    expect(r.skipped).toEqual([]);
    expect(r.omitted).toMatchObject([
      { kind: 'item', id: plant, reason: expect.stringMatching(/doplněk a štafáž/) },
    ]);
    const broken = { ...f.model.items[chair as string]!, typeId: 'neni' };
    const bad = exportIfcReport({ ...f.model, items: { ...f.model.items, [broken.id]: broken } });
    expect(bad.skipped).toEqual([{ kind: 'item', id: chair, reason: 'typ předmětu neni neexistuje' }]);
    expect(stepProblems(bad.text)).toEqual([]);
  });
});
