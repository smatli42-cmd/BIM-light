// Poloha v S-JTSK, terén a parcely v IFC (návrh terénu kap. 4, základ 17), čtení zpět knihovnou web-ifc.
// Přepočet do mapy je v testu znovu podle vzorce normy IFC, ne voláním jádra.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { toJtsk, type Georeference, type GridSource, type Model } from '@bim-light/core';
import { sequentialIds } from '../../core/src/ids/index.ts';
import { buildSample, findSample } from '../../core/src/samples/index.ts';
import { gridHeights } from '../../core/src/terrain/grid.ts';
import { fixture, room } from '../../core/src/testing/fixture.ts';
import { exportIfcReport } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

type Reader = Awaited<ReturnType<typeof ifcReader>>;
type Ifc = ReturnType<Reader>;
type P3 = readonly [number, number, number];
let open: Reader;
let hill: Model;
beforeAll(async () => {
  open = await ifcReader();
  hill = buildSample(findSample('teren')!, sequentialIds());
});

const num = (v: unknown) => Number((v as { value: unknown }).value);
const ref = (v: unknown) => (v as { value: number }).value;
const refs = (v: unknown) => (v as { value: number }[]).map((x) => x.value);

/** Převod podle IfcMapConversion: bod souboru (mm) → východ, sever, výška (m), a zpět. */
function conversion(ifc: Ifc) {
  const [c] = ifc.lines(WebIFC.IFCMAPCONVERSION);
  if (!c) throw new Error('poloha chybí');
  const [e, n, h, k] = [num(c.Eastings), num(c.Northings), num(c.OrthogonalHeight), num(c.Scale)];
  const a = Math.atan2(num(c.XAxisOrdinate), num(c.XAxisAbscissa));
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  return {
    toMap: ([x, y, z]: P3): P3 => [e + k * (x * cos - y * sin), n + k * (x * sin + y * cos), h + k * z],
    toFile: ([E, N, H]: P3): P3 => [
      ((E - e) * cos + (N - n) * sin) / k,
      (-(E - e) * sin + (N - n) * cos) / k,
      (H - h) / k,
    ],
  };
}

const placed = (georef: Georeference): Model => {
  const f = fixture();
  room(f);
  return { ...f.model, project: { ...f.model.project, georef } };
};
const near = (a: readonly number[], b: readonly number[], digits: number) =>
  a.forEach((v, i) => expect(v).toBeCloseTo(b[i] as number, digits));

describe('zaklady 17: poloha v S-JTSK v exportu IFC', () => {
  it('zaklady 17: EPSG:5514, obě souřadnice záporné, výška Bpv; bod známý z ruky tam a zpět', () => {
    // Natočení 90° po směru hodin: osa Y stavby míří na východ, osa X na jih.
    const georef = { sjtskY: 741_675.5, sjtskX: 1_044_025.25, rotationDeg: 90, elevationBpv: 251.5 };
    const text = exportIfcReport(placed(georef)).text;
    expect(stepProblems(text)).toEqual([]);
    const ifc = open(text);
    const [crs] = ifc.lines(WebIFC.IFCPROJECTEDCRS);
    expect([crs?.Name?.value, crs?.VerticalDatum?.value]).toEqual(['EPSG:5514', 'Bpv']);
    const { toMap, toFile } = conversion(ifc);
    near(toMap([0, 0, 0]), [-741_675.5, -1_044_025.25, 251.5], 6);
    near(toMap([2000, 10_000, 3000]), [-741_665.5, -1_044_027.25, 254.5], 6);
    near(toFile([-741_665.5, -1_044_027.25, 254.5]), [2000, 10_000, 3000], 3);
    ifc.close();
  });

  it('zaklady 17: šikmé natočení – roh 200 m od počátku sedí s přepočtem programu na milimetr', () => {
    const georef = { sjtskY: 700_000.123, sjtskX: 1_060_000.456, rotationDeg: 36.12, elevationBpv: 244.05 };
    const ifc = open(exportIfcReport(placed(georef)).text);
    const { toMap, toFile } = conversion(ifc);
    const p = [200_000, -150_000, 0] as const;
    const map = toMap(p);
    near(map.slice(0, 2), toJtsk(georef, { x: p[0], y: p[1] }), 3);
    near(toFile(map), p, 3);
    // Sever sítě v osách stavby: o 36,12° proti směru hodin od osy Y.
    const north = ifc.lines(WebIFC.IFCGEOMETRICREPRESENTATIONCONTEXT)[0]?.TrueNorth;
    const dir = ifc.lines(WebIFC.IFCDIRECTION).find((d) => d.expressID === ref(north));
    const [nx = 0, ny = 0] = (dir?.DirectionRatios as unknown as { value: number }[]).map((v) =>
      Number(v.value),
    );
    expect((Math.atan2(-nx, ny) * 180) / Math.PI).toBeCloseTo(36.12, 3);
    ifc.close();
  });

  it('zaklady 17: projekt bez polohy nemá IfcMapConversion a sever je osa Y', () => {
    const f = fixture();
    room(f);
    const { text } = exportIfcReport(f.model);
    expect(text).not.toMatch(/IFCMAPCONVERSION|IFCPROJECTEDCRS|IFCGEOGRAPHICELEMENT|FootPrint/);
    expect(text).toContain('=IFCDIRECTION((0.,1.));');
    expect(text.split('=IFCSITE(')).toHaveLength(2);
  });
});

describe('navrh-teren 4: terén v exportu IFC', () => {
  it('navrh-teren 4: IfcGeographicElement TERRAIN v IfcSite, síť v místech bodů ČÚZK na centimetr', () => {
    const r = exportIfcReport(hill);
    expect(stepProblems(r.text)).toEqual([]);
    expect(r.skipped).toEqual([]);
    const ifc = open(r.text);
    const [t] = ifc.lines(WebIFC.IFCGEOGRAPHICELEMENT);
    expect(t?.GlobalId?.value).toBe(hill.site!.terrain!.id);
    expect(t?.PredefinedType?.value).toBe('TERRAIN');
    const site = ifc.byGlobalId(WebIFC.IFCSITE).get(hill.site!.id);
    const rel = ifc
      .lines(WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE)
      .find((x) => refs(x.RelatedElements).includes(t!.expressID));
    expect(ref(rel?.RelatingStructure)).toBe(site?.expressID);

    const g = hill.site!.terrain!.sources[0] as GridSource;
    const { triangles, open: rim } = ifc.body(t!.expressID);
    expect(triangles).toHaveLength(2 * (g.cols - 1) * (g.rows - 1));
    // Povrch bez děr: volné jsou jen hrany po obvodu.
    expect(rim).toBe(2 * (g.cols - 1 + g.rows - 1));
    const { toMap } = conversion(ifc);
    const z = gridHeights(g);
    const seen = new Set<number>();
    let worst = 0;
    for (const p of triangles.flat()) {
      const [e, n, h] = toMap(p as unknown as P3);
      const [i, j] = [Math.round((e - g.x0) / g.step), Math.round((n - g.y0) / g.step)];
      const off = [e - g.x0 - i * g.step, n - g.y0 - j * g.step, h - (z[j * g.cols + i] as number)];
      worst = Math.max(worst, ...off.map(Math.abs));
      seen.add(j * g.cols + i);
    }
    expect(worst).toBeLessThan(0.01);
    expect(seen.size).toBe(g.cols * g.rows);
    // Trojúhelníky jsou lícem nahoru.
    expect(
      triangles.every(([a, b, c]) => (b[0]! - a[0]!) * (c[1]! - a[1]!) > (b[1]! - a[1]!) * (c[0]! - a[0]!)),
    ).toBe(true);
    ifc.close();
  });

  it('navrh-teren 4: druhý podklad přes první – povrch je v každém místě jednou', () => {
    const grid = (x0: number, z: number) => ({ x0, y0: -1_044_050, step: 50, cols: 3, rows: 3, elevations: Array(9).fill(z), fetched: '2026-12-24', origin: 'other' }); // prettier-ignore
    const f = fixture();
    const georef = { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 20, elevationBpv: 250 };
    f.run('terrain.create', { grid: grid(-741_700, 250), georef });
    f.run('terrain.addSource', { grid: grid(-741_650, 252) });
    const ifc = open(exportIfcReport(f.model).text);
    const [t] = ifc.lines(WebIFC.IFCGEOGRAPHICELEMENT);
    const { triangles, box } = ifc.body(t!.expressID);
    const area = triangles.reduce(
      (s, [a, b, c]) => s + ((b[0]! - a[0]!) * (c[1]! - a[1]!) - (b[1]! - a[1]!) * (c[0]! - a[0]!)) / 2e6,
      0,
    );
    // Dvě sítě 100 × 100 m s překryvem 50 m.
    expect(area).toBeCloseTo(15_000, 0);
    near([box[2], box[5]], [0, 2000], 1);
    ifc.close();
  });

  it('navrh-teren 4: parcely jsou dílčí IfcSite s číslem, obrysem v S-JTSK a výměrou, bez vlastníka', () => {
    const owned = {
      ...hill,
      site: { ...hill.site!, parcels: hill.site!.parcels.map((p) => ({ ...p, owner: 'Jan Vymyšlený' })) },
    } as Model;
    const r = exportIfcReport(owned);
    expect(r.text).not.toMatch(/Jan Vymy/);
    const ifc = open(r.text);
    const { toMap } = conversion(ifc);
    const sites = ifc.byGlobalId(WebIFC.IFCSITE);
    const line = new Map(
      [WebIFC.IFCPRODUCTDEFINITIONSHAPE, WebIFC.IFCSHAPEREPRESENTATION, WebIFC.IFCGEOMETRICCURVESET, WebIFC.IFCPOLYLINE, WebIFC.IFCCARTESIANPOINT, WebIFC.IFCQUANTITYAREA] // prettier-ignore
        .flatMap((type) => ifc.lines(type))
        .map((l) => [l.expressID, l]),
    );
    const parts = ifc
      .lines(WebIFC.IFCRELAGGREGATES)
      .filter((x) => ref(x.RelatingObject) === sites.get(hill.site!.id)?.expressID)
      .flatMap((x) => refs(x.RelatedObjects));
    for (const p of hill.site!.parcels) {
      const e = sites.get(p.id)!;
      expect(parts).toContain(e.expressID);
      expect([e.LandTitleNumber?.value, e.CompositionType?.value]).toEqual([p.number, 'PARTIAL']);
      const rep = line.get(refs(line.get(ref(e.Representation))!.Representations)[0]!)!;
      const curves = refs(line.get(refs(rep.Items)[0]!)!.Elements);
      expect(curves).toHaveLength(p.rings.length);
      const pts = refs(line.get(curves[0]!)!.Points).map((id) =>
        (line.get(id)!.Coordinates as unknown as { value: number }[]).map((v) => Number(v.value)),
      );
      expect(pts).toHaveLength(p.rings[0]!.length + 1);
      p.rings[0]!.forEach((q, i) => near(toMap([pts[i]![0]!, pts[i]![1]!, 0]).slice(0, 2), q, 3));
    }
    // Parcela 12/3 z ruky: (−4456 + 6372 + 6844 − 3176) / 2 = 2792 m².
    const areas = ifc.lines(WebIFC.IFCQUANTITYAREA).filter((q) => String(q.Name?.value) === 'GrossArea');
    expect(num(areas[0]!.AreaValue)).toBeCloseTo(2792, 3);
    ifc.close();
  });

  it('navrh-teren 4: ukázka situace – 28 parcel, snímek jen ve zprávě, uvedení zdroje ČÚZK', () => {
    const m = buildSample(findSample('situace')!, sequentialIds());
    const r = exportIfcReport(m);
    expect(stepProblems(r.text)).toEqual([]);
    expect(r.skipped).toEqual([]);
    expect(r.omitted.map((x) => x.kind)).toEqual(['siteImage']);
    expect(r.text).not.toMatch(/base64/);
    const ifc = open(r.text);
    const own = ifc.lines(WebIFC.IFCSITE).filter((s) => s.LandTitleNumber?.value);
    expect(own).toHaveLength(m.site!.parcels.length);
    const by = (n: string) => own.find((s) => s.LandTitleNumber?.value === n);
    expect(by('2281/99')?.ObjectType?.value).toBe('řešený pozemek');
    expect(by('2281/99')?.Description?.value).toBeUndefined();
    expect(by('2268')?.Description?.value).toBe('Podklad: ČÚZK, 2026, CC BY 4.0, upraveno');
    ifc.close();
  });

  it('revize 48-1: terén a parcely se počítají; bez polohy projektu jsou ve zprávě s důvodem', () => {
    const full = exportIfcReport(hill);
    expect(full.written).toBe(exportIfcReport({ ...hill, site: undefined } as unknown as Model).written + 4);
    const georef = { ...hill.project.georef, sjtskY: 0, sjtskX: 0 };
    const r = exportIfcReport({ ...hill, project: { ...hill.project, georef } });
    expect(r.skipped.map((x) => x.kind)).toEqual(['terrain', 'parcel', 'parcel', 'parcel']);
    expect(r.skipped[0]?.reason).toBe('projekt nemá polohu v S-JTSK');
    expect(r.text).not.toMatch(/IFCGEOGRAPHICELEMENT|GEOMETRICCURVESET/);
  });
});

describe('navrh-situace S3 4: přípojky v IFC', () => {
  it('potrubí a kabel na pozemku, délka a pásmo ve vlastnostech, trasa v S-JTSK na místě', () => {
    const m = buildSample(findSample('situace-site')!, sequentialIds());
    const { text, skipped } = exportIfcReport(m);
    expect(stepProblems(text)).toEqual([]);
    expect(skipped.filter((x) => JSON.stringify(x).includes('řípojk'))).toEqual([]);
    const ifc = open(text);
    expect(ifc.lines(WebIFC.IFCPIPESEGMENT)).toHaveLength(2);
    expect(ifc.lines(WebIFC.IFCCABLESEGMENT)).toHaveLength(1);
    expect(text).toMatch(/IFCPROPERTYSINGLEVALUE\('ProtectionZone',\$,IFC\w+\('1,5 m na/);
    const lengths = [...text.matchAll(/IFCQUANTITYLENGTH\('Length',\$,\$,(\d+)\.?(\d*)/g)].map((x) => Number(`${x[1]}.${x[2]}`)); // prettier-ignore
    for (const l of [12_400, 18_000, 8400]) expect(lengths.some((x) => Math.abs(x - l) < 15)).toBe(true);
    const { toMap } = conversion(ifc);
    const points = new Map(ifc.lines(WebIFC.IFCCARTESIANPOINT).map((p) => [p.expressID, p.Coordinates]));
    const axis = ifc.lines(WebIFC.IFCPOLYLINE).map((p) =>
      refs(p.Points).map((id) => {
        const c = (points.get(id) as unknown as unknown[]).map(num);
        return toMap([c[0] ?? 0, c[1] ?? 0, c[2] ?? 0]);
      }),
    );
    for (const u of m.site!.utilities!) {
      const [e, n] = u.points.at(-1)!;
      expect(axis.some((l) => l.some((p) => Math.hypot(p[0] - e, p[1] - n) < 0.01))).toBe(true);
    }
  });
});
