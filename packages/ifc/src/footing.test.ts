// Základové pasy v IFC (návrh základů kap. 4), čtení zpět knihovnou web-ifc. Objemy hlídá i ruční výpočet
// ze STAV-zaklady 6: 29,55 m² × 0,5 m = 14,78 m³ betonu.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { foundationBill, foundationRelations, type FoundationBillRow, type Model } from '@bim-light/core';
import { sequentialIds } from '../../core/src/ids/index.ts';
import { buildSample, findSample } from '../../core/src/samples/index.ts';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

type Reader = Awaited<ReturnType<typeof ifcReader>>;
type Ifc = ReturnType<Reader>;
let open: Reader;
let house: Model;
beforeAll(async () => {
  open = await ifcReader();
  house = buildSample(findSample('zaklady')!, sequentialIds());
});

const ref = (v: unknown) => (v as { value: number }).value;
const refs = (v: unknown) => (v as { value: number }[]).map((x) => x.value);
const name = (l: object) => String((l as { Name?: { value: unknown } }).Name?.value);
const at = (ifc: Ifc, type: number) => new Map(ifc.lines(type).map((l) => [l.expressID, l]));
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const billSum = (rows: readonly FoundationBillRow[], key: 'concrete' | 'formwork' | 'base') =>
  sum(rows.map((r) => r[key] ?? 0));

/** Objemy částí všech základů podle množství v souboru (m³). */
function partVolumes(ifc: Ifc): Map<string, number> {
  const [vol, out] = [at(ifc, WebIFC.IFCQUANTITYVOLUME), new Map<string, number>()];
  for (const q of ifc.lines(WebIFC.IFCPHYSICALCOMPLEXQUANTITY))
    for (const id of refs(q.HasQuantities)) {
      const v = vol.get(id)?.VolumeValue?.value;
      if (v !== undefined) out.set(name(q), (out.get(name(q)) ?? 0) + Number(v));
    }
  return out;
}

describe('navrh-zaklady 4: pasy v exportu IFC', () => {
  it('navrh-zaklady 4: pas je IfcFooting STRIP_FOOTING s typem, v podlaží a s vazbou na svou stěnu', () => {
    const r = exportIfcReport(house);
    expect(stepProblems(r.text)).toEqual([]);
    expect(r.skipped).toEqual([]);
    const ifc = open(r.text);
    const footings = ifc.byGlobalId(WebIFC.IFCFOOTING);
    expect([...footings.keys()].sort()).toEqual(Object.keys(house.footings).sort());
    for (const f of footings.values()) expect(f.PredefinedType?.value).toBe('STRIP_FOOTING');
    const types = ifc.lines(WebIFC.IFCFOOTINGTYPE);
    expect(types).toHaveLength(1);
    const typed = ifc
      .lines(WebIFC.IFCRELDEFINESBYTYPE)
      .find((x) => ref(x.RelatingType) === types[0]!.expressID);
    expect(refs(typed?.RelatedObjects)).toHaveLength(5);
    const walls = ifc.byGlobalId(WebIFC.IFCWALL);
    const links = ifc
      .lines(WebIFC.IFCRELCONNECTSELEMENTS)
      .map((x) => [ref(x.RelatingElement), ref(x.RelatedElement)]);
    const wanted = foundationRelations(house).map((x) => [
      footings.get(x.footingId)?.expressID,
      walls.get(x.hostId)?.expressID,
    ]);
    expect(links).toEqual(expect.arrayContaining(wanted));
    expect(links).toHaveLength(5);
    const inStorey = ifc
      .lines(WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE)
      .flatMap((x) => refs(x.RelatedElements));
    for (const f of footings.values()) expect(inStorey).toContain(f.expressID);
    ifc.close();
  });

  it('navrh-zaklady 4: každá část má vlastní těleso a materiál, spojené stejným jménem', () => {
    const ifc = open(exportIfcReport(house).text);
    const parts = Object.values(house.footingTypes)
      .find((t) => t.id === Object.values(house.footings)[0]!.typeId)!
      .parts.map((p) => [p.name, house.materials[p.materialId]!.name]);
    expect(parts.length).toBeGreaterThan(1);
    const mats = at(ifc, WebIFC.IFCMATERIAL);
    const own = ifc
      .lines(WebIFC.IFCMATERIALCONSTITUENT)
      .map((x) => [name(x), name(mats.get(ref(x.Material))!)]);
    expect(own).toEqual(expect.arrayContaining(parts));
    const reps = at(ifc, WebIFC.IFCSHAPEREPRESENTATION);
    const shape = [...at(ifc, WebIFC.IFCPRODUCTDEFINITIONSHAPE).values()];
    for (const f of ifc.lines(WebIFC.IFCFOOTING)) {
      const def = shape.find((s) => s.expressID === ref(f.Representation))!;
      const body = refs(reps.get(refs(def.Representations)[0]!)?.Items);
      const aspects = ifc
        .lines(WebIFC.IFCSHAPEASPECT)
        .filter((a) => ref(a.PartOfProductDefinitionShape) === def.expressID);
      expect(aspects.map(name).sort()).toEqual(parts.map((p) => p[0]).sort());
      const split = aspects.map((a) => refs(reps.get(refs(a.ShapeRepresentations)[0]!)?.Items).length);
      expect(sum(split)).toBe(body.length);
    }
    ifc.close();
  });

  it('navrh-zaklady 4: beton je jednou – 14,78 m³ jako ve výkazu, tělesa uzavřená a sedí s množstvím', () => {
    const rows = foundationBill(house, () => true).filter((x) => house.footings[x.id]);
    expect(billSum(rows, 'concrete')).toBeCloseTo(14.78, 6);
    const ifc = open(exportIfcReport(house).text);
    const type = Object.values(house.footingTypes).find(
      (t) => t.id === Object.values(house.footings)[0]!.typeId,
    )!;
    const byPart = partVolumes(ifc);
    const volume = (formwork: boolean) =>
      sum(type.parts.filter((p) => !!p.formwork === formwork).map((p) => byPart.get(p.name) ?? 0));
    expect(volume(false)).toBeCloseTo(29.55 * 0.5, 2);
    // Tvárnice má šířku nosné vrstvy stěny, 300 mm.
    expect((volume(true) * 1000) / 300).toBeCloseTo(billSum(rows, 'formwork'), 1);
    const bodies = ifc.lines(WebIFC.IFCFOOTING).map((f) => ifc.body(f.expressID));
    for (const b of bodies) {
      expect(b.open).toBe(0);
      expect([Math.round(b.box[2]), Math.round(b.box[5])]).toEqual([-1300, -300]);
    }
    expect(sum(bodies.map((b) => b.volume / 1e9))).toBeCloseTo(volume(true) + volume(false), 3);
    ifc.close();
  });

  it('navrh-zaklady 4: Qto_FootingBaseQuantities v mm a m³, stav a třída betonu', () => {
    const ifc = open(exportIfcReport(house).text);
    const all = [WebIFC.IFCQUANTITYLENGTH, WebIFC.IFCQUANTITYVOLUME].flatMap((t) => ifc.lines(t));
    const value = new Map(
      all.map((q) => [q.expressID, [name(q), Number((q.LengthValue ?? q.VolumeValue)?.value)]]),
    );
    const bodies = new Map(
      ifc.lines(WebIFC.IFCFOOTING).map((f) => [f.expressID, ifc.body(f.expressID).volume / 1e9]),
    );
    const sets = ifc.lines(WebIFC.IFCELEMENTQUANTITY).filter((x) => name(x) === 'Qto_FootingBaseQuantities');
    expect(sets).toHaveLength(5);
    let total = 0;
    for (const set of sets) {
      const q = Object.fromEntries(refs(set.Quantities).map((id) => value.get(id)!)) as Record<
        string,
        number
      >;
      const rel = ifc
        .lines(WebIFC.IFCRELDEFINESBYPROPERTIES)
        .find((x) => ref(x.RelatingPropertyDefinition) === set.expressID);
      expect([q['Width'], q['Height']]).toEqual([600, 1000]);
      expect(q['NetVolume']).toBeCloseTo(bodies.get(refs(rel?.RelatedObjects)[0]!)!, 3);
      expect(q['GrossVolume']).toBe(q['NetVolume']);
      total += q['Length']!;
    }
    // 29,55 m² spáry / šířka 0,6 m = 49,25 m čisté délky.
    expect(total).toBeCloseTo(49_250, 0);
    const props = ifc.lines(WebIFC.IFCPROPERTYSINGLEVALUE).filter((p) => name(p) === 'StrengthClass');
    expect(props.map((p) => p.NominalValue?.value)).toEqual(
      Object.values(house.footings).map((f) => house.footingTypes[f.typeId]!.concreteClass),
    );
    const psets = ifc.lines(WebIFC.IFCPROPERTYSET).filter((p) => name(p) === 'Pset_FootingCommon');
    expect(psets.map((p) => refs(p.HasProperties).length)).toEqual([2, 2, 2, 2, 2]);
    ifc.close();
  });

  it('navrh-zaklady 4: deska je bez pasů, které jí procházejí – objem jako beton a štěrk ve výkazu', () => {
    const rows = foundationBill(house, () => true).filter((x) => !house.footings[x.id]);
    const ifc = open(exportIfcReport(house).text);
    const slabs = [...ifc.byGlobalId(WebIFC.IFCSLAB)].filter(([id]) => rows.some((r) => r.id === id));
    expect(slabs).toHaveLength(1);
    const { volume, open: gaps } = ifc.body(slabs[0]![1].expressID);
    expect(gaps).toBe(0);
    expect(volume / 1e9).toBeCloseTo(billSum(rows, 'concrete') + billSum(rows, 'base'), 1);
    ifc.close();
  });

  it('navrh-zaklady 4: různě hluboké pasy (ukázka kontroly) se neprolínají a sedí s výkazem', () => {
    const m = buildSample(findSample('zaklady-kontrola')!, sequentialIds());
    const r = exportIfcReport(m);
    expect(stepProblems(r.text)).toEqual([]);
    const ifc = open(r.text);
    const rows = foundationBill(m, () => true).filter((x) => m.footings[x.id]);
    const beton = [...partVolumes(ifc)].filter(([n]) => !/bednění/i.test(n));
    expect(sum(beton.map(([, v]) => v))).toBeCloseTo(billSum(rows, 'concrete') + billSum(rows, 'base'), 1);
    for (const f of ifc.lines(WebIFC.IFCFOOTING)) expect(ifc.body(f.expressID).open).toBe(0);
    ifc.close();
  });

  it('revize 48-1: základ bez typu a základ bez stěny jsou ve zprávě, ostatní se zapíšou', () => {
    const [a, b] = Object.values(house.footings) as [Model['footings'][string], Model['footings'][string]];
    const rel = foundationRelations(house).find((x) => x.footingId === b.id)!;
    const relations = Object.fromEntries(Object.entries(house.relations).filter(([id]) => id !== rel.id));
    const m = { ...house, relations, footings: { ...house.footings, [a.id]: { ...a, typeId: 'neni' } } };
    const r = exportIfcReport(m);
    expect(r.skipped).toEqual([
      { kind: 'footing', id: a.id, reason: 'typ základu neni neexistuje' },
      expect.objectContaining({ kind: 'footing', id: b.id }),
    ]);
    expect(r.text.split('=IFCFOOTING(').length - 1).toBe(3);
    expect(r.written).toBe(exportIfcReport(house).written - 2);
    expect(stepProblems(r.text)).toEqual([]);
  });

  it('fronta R1225-1: pas uložený bez tvaru (celý v jiném) export vynechá a řekne proč', () => {
    const [a] = Object.values(house.footings) as [Model['footings'][string]];
    const rel = foundationRelations(house).find((x) => x.footingId === a.id)!;
    const m: Model = {
      ...house,
      footings: { ...house.footings, dvojnik: { ...a, id: 'dvojnik' } },
      relations: { ...house.relations, vazba: { ...rel, id: 'vazba', footingId: 'dvojnik' } },
    };
    const r = exportIfcReport(m);
    expect(r.skipped).toEqual([
      { kind: 'footing', id: 'dvojnik', reason: 'nemá vlastní tvar: celý leží v jiném základu' },
    ]);
    expect(r.written).toBe(exportIfcReport(house).written);
    expect(stepProblems(r.text)).toEqual([]);
  });
});
