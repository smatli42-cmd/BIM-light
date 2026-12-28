// Podhled v IFC po částech (návrh podhledů P8): soubor se čte zpátky knihovnou web-ifc, čísla se počítají z přečtených těles.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { sequentialIds } from '../../core/src/ids/index.ts';
import { electroTypeId } from '../../core/src/electro/library-item.ts';
import { ELECTRO_LIBRARY } from '../../core/src/electro/library.ts';
import { box, flat } from '../../core/src/ceiling/testing.ts';
import { buildSample } from '../../core/src/samples/build.ts';
import { CEILING_FIXTURES } from '../../core/src/samples/scenes-podhledy-zarizeni.ts';
import type { Model } from '../../core/src/model/types.ts';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

const P = 'navrh-podhledy P8';
type Reader = Awaited<ReturnType<typeof ifcReader>>;
type Ref = { value: number };
let read: Reader;
beforeAll(async () => {
  read = await ifcReader();
});

/** Otevře export a vrátí strom: co je v čem podle vztahů v souboru. */
function open(m: Model, ceilingParts = true) {
  const { text, skipped } = exportIfcReport(m, { ceilingParts });
  expect(skipped).toEqual([]);
  expect(stepProblems(text)).toEqual([]);
  const file = read(text);
  const all = [
    WebIFC.IFCCOVERING,
    WebIFC.IFCLIGHTFIXTURE,
    WebIFC.IFCAIRTERMINAL,
    WebIFC.IFCSENSOR,
    WebIFC.IFCDOOR,
    WebIFC.IFCAUDIOVISUALAPPLIANCE,
    WebIFC.IFCCOMMUNICATIONSAPPLIANCE,
  ].flatMap((t) => file.lines(t));
  const byId = new Map(all.map((l) => [l.expressID, l]));
  const refs = (v: unknown) => (v as Ref[]).map((r) => r.value);
  const one = (v: unknown) => (v as Ref).value;
  const under = (type: number, whole: string, parts: string, id: number) =>
    file.lines(type).flatMap((r) => (one(r[whole]) === id ? refs(r[parts]) : []));
  const inside = (id: number) =>
    under(WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE, 'RelatingStructure', 'RelatedElements', id).flatMap(
      (e) => byId.get(e) ?? [],
    );
  const parts = (id: number) =>
    under(WebIFC.IFCRELAGGREGATES, 'RelatingObject', 'RelatedObjects', id).flatMap((e) => byId.get(e) ?? []);
  /** Množství prvku podle názvu. */
  const amounts = (id: number) => {
    const sets = new Map(file.lines(WebIFC.IFCELEMENTQUANTITY).map((q) => [q.expressID, q]));
    const list = [...file.lines(WebIFC.IFCQUANTITYAREA), ...file.lines(WebIFC.IFCQUANTITYLENGTH)];
    const values = new Map(list.map((q) => [q.expressID, q]));
    const own = file
      .lines(WebIFC.IFCRELDEFINESBYPROPERTIES)
      .filter((r) => refs(r.RelatedObjects).includes(id))
      .flatMap((r) => sets.get(one(r.RelatingPropertyDefinition)) ?? []);
    return Object.fromEntries(
      own
        .flatMap((s) => refs(s.Quantities))
        .flatMap((q) => values.get(q) ?? [])
        .map((q) => [String(q.Name?.value), Number((q.AreaValue ?? q.LengthValue)?.value)]),
    );
  };
  return { ...file, inside, parts, amounts };
}
const kind = (l: Record<string, { value: unknown }>) => l['PredefinedType']?.value;
const name = (l: Record<string, { value: unknown }>) => String(l['Name']?.value);

describe(`${P}: IFC čtené knihovnou web-ifc`, () => {
  it(`${P}: podhled je v místnosti, úrovně a čela jsou jeho části, výměry sedí s výpisem`, () => {
    const f = open(buildSample(CEILING_FIXTURES, sequentialIds()));
    const space = f.lines(WebIFC.IFCSPACE).find((s) => f.inside(s.expressID).length)!;
    const ceilings = f.inside(space.expressID).filter((l) => kind(l) === 'CEILING');
    expect(ceilings).toHaveLength(1);
    const whole = ceilings[0]!;
    // Celek je ve stavbě jednou: v podlaží už není.
    for (const st of f.lines(WebIFC.IFCBUILDINGSTOREY))
      expect(f.inside(st.expressID).map(kind)).not.toContain('CEILING');
    const covers = f.lines(WebIFC.IFCRELCOVERSSPACES).map((r) => (r.RelatingSpace as unknown as Ref).value);
    expect(covers).toEqual([space.expressID]);

    const parts = f.parts(whole.expressID);
    const levels = parts.filter((l) => kind(l) === 'CEILING');
    expect(levels.map((l) => f.amounts(l.expressID)['GrossArea'])).toEqual([18.84, 8.7, 5.4, 1.62]);
    const edges = parts.filter((l) => kind(l) === 'MOLDING');
    const sum = (k: string, n: string) =>
      edges.filter((e) => name(e) === n).reduce((a, e) => a + (f.amounts(e.expressID)[k] ?? 0), 0);
    expect(sum('Length', 'LED kaslík')).toBe(21300);
    expect(sum('Length', 'Záclonový kaslík')).toBe(7200);
    expect(edges.reduce((a, e) => a + (f.amounts(e.expressID)['NetArea'] ?? 0), 0)).toBeCloseTo(7.66, 1);
    f.close();
  });

  it(`${P}: přečtená tělesa jsou uzavřená, ve správné výšce a dávají objem desek`, () => {
    const f = open(buildSample(CEILING_FIXTURES, sequentialIds()));
    const space = f.lines(WebIFC.IFCSPACE).find((s) => f.inside(s.expressID).length)!;
    const whole = f.inside(space.expressID).find((l) => kind(l) === 'CEILING')!;
    const parts = f.parts(whole.expressID);
    const bodies = parts.map((l) => ({ l, b: f.body(l.expressID) }));
    expect(bodies.map(({ b }) => b.open)).toEqual(bodies.map(() => 0));
    const levels = bodies.filter(({ l }) => kind(l) === 'CEILING').map(({ b }) => b);
    expect(levels.map((b) => [Math.round(b.box[2]), Math.round((b.box[5] - b.box[2]) * 10)])).toEqual([
      [2650, 125],
      [2500, 125],
      [2400, 125],
      [2400, 125],
    ]);
    // Úroveň nad linkou: 5,40 m² bez výřezů čtyř bodovek a výustky, deska 12,5 mm.
    const drop = levels[2]!;
    const net = f.amounts(parts.find((l) => name(l).includes('Nad linkou'))!.expressID)['NetArea']!;
    expect(net).toBeLessThan(5.4);
    expect(drop.volume / 12.5 / 1e6).toBeCloseTo(net, 1);
    // Všechno leží v půdorysu místnosti 7 200 × 5 000.
    for (const { b } of bodies) {
      expect(b.box[0]).toBeGreaterThan(-1);
      expect(b.box[3]).toBeLessThan(7201);
      expect(b.box[5]).toBeLessThanOrEqual(2801);
    }
    f.close();
  });

  it(`${P}: zařízení jsou ve své třídě v téže místnosti, na svém místě a ve výšce úrovně`, () => {
    const f = open(buildSample(CEILING_FIXTURES, sequentialIds()));
    const space = f.lines(WebIFC.IFCSPACE).find((s) => f.inside(s.expressID).length)!;
    const kinds = f
      .inside(space.expressID)
      .map(kind)
      .filter((k) => k !== 'CEILING');
    const count = (k: string) => kinds.filter((x) => x === k).length;
    expect(kinds).toHaveLength(12);
    expect(['POINTSOURCE', 'DIFFUSER', 'TRAPDOOR', 'SMOKESENSOR'].map(count)).toEqual([9, 1, 1, 1]);
    const vent = f.body(f.lines(WebIFC.IFCAIRTERMINAL)[0]!.expressID);
    expect(vent.box.slice(0, 5).map(Math.round)).toEqual([1200, 4200, 2397, 2400, 4300]);
    const spot = f.lines(WebIFC.IFCLIGHTFIXTURE).find((l) => name(l).startsWith('Bodovka'))!;
    const at = f.body(spot.expressID);
    expect([(at.box[0] + at.box[3]) / 2, (at.box[1] + at.box[4]) / 2, at.box[2]].map(Math.round)).toEqual([
      450, 3950, 2395,
    ]);
    expect(at.colors.length).toBeGreaterThan(1);
    expect(f.lines(WebIFC.IFCRELCONNECTSELEMENTS)).toHaveLength(12);
    f.close();
  });

  it(`${P}: rovný podhled je jeden prvek, šikmé čelo síť a podhled mimo místnost je v podlaží`, () => {
    const t = flat();
    const ceilingId = t.add({ clearHeight: 2650 });
    const plain = open(t.f.model);
    expect(plain.lines(WebIFC.IFCCOVERING)).toHaveLength(1);
    expect(plain.amounts(plain.lines(WebIFC.IFCCOVERING)[0]!.expressID)).toMatchObject({ NetArea: 36 });
    plain.close();
    const [levelId] = t.f.run('ceiling.addLevel', {
      ...{ ceilingId, kind: 'island', clearHeight: 2400, radius: 200 },
      ...{ center: { x: 1900, y: 2300 }, width: 1200, depth: 1200 },
    });
    t.f.run('ceiling.setEdge', { ceilingId, a: levelId, b: 'base', edge: 'sloped' });
    const sloped = open(t.f.model);
    const edge = sloped.lines(WebIFC.IFCCOVERING).find((l) => kind(l) === 'MOLDING')!;
    const body = sloped.body(edge.expressID);
    expect([body.open, Math.round(body.box[2])]).toEqual([0, 2400]);
    sloped.close();
    const out = flat();
    out.add({ points: box(9000, 0, 11000, 2000), clearHeight: 2500 });
    const f = open(out.f.model);
    const storey = f.lines(WebIFC.IFCBUILDINGSTOREY)[0]!;
    expect(f.inside(storey.expressID).map(kind)).toContain('CEILING');
    f.close();
  });

  it(`${P}: vypnuté = podhled zůstane jedním prvkem v podlaží a bez zařízení`, () => {
    const f = open(buildSample(CEILING_FIXTURES, sequentialIds()), false);
    expect(f.lines(WebIFC.IFCCOVERING).filter((l) => kind(l) === 'CEILING')).toHaveLength(1);
    expect(f.lines(WebIFC.IFCLIGHTFIXTURE)).toEqual([]);
    f.close();
  });

  it(`${P}: každý stropní prvek z knihovny elektra převzatý do podhledu dá platný soubor`, () => {
    const t = flat();
    const ceilingId = t.add({ clearHeight: 2650 });
    const keys = ELECTRO_LIBRARY.filter((i) => i.mount === 'ceiling').map((i) => i.key);
    keys.forEach((key, n) => {
      const point = { x: 500 + 500 * n, y: 1000 };
      t.f.run('electro.create', { storeyId: t.f.storeyId, typeId: electroTypeId(key), point });
    });
    t.f.run('ceiling.adoptFixtures', { ceilingId });
    const f = open(t.f.model);
    const space = f.lines(WebIFC.IFCSPACE)[0]!;
    expect(f.inside(space.expressID)).toHaveLength(keys.length + 1);
    f.close();
  });
});
