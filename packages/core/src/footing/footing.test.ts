// Pasy pod stěnami (docs/navrh-zaklady.md, etapa Z1): příklady 1–5, 7, 9 a 10 na domě z makety.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { bareHouse as house } from '../testing/foundation-house.ts';
import { wallPlace } from './candidates.ts';
import { foundation, mergedOutline } from './foundation.ts';
import { totalQuantities } from './quantities.ts';
import { foundationSummary } from './summary.ts';
import { footingUnder } from './resolve.ts';

const N = 'navrh-zaklady Z1';
type House = ReturnType<typeof house>;

const total = (h: House) => totalQuantities(foundation(h.model));
const of = (h: House, wallId: string) => {
  const f = footingUnder(h.model, wallId);
  const s = foundation(h.model).find((x) => x.footing.id === f?.id);
  if (!s) throw new Error('Stěna nemá základ');
  return s;
};
const strips = (h: House) => foundation(h.model).flatMap((s) => s.bodies.slice(-1));
const box = (pts: readonly { x: number; y: number }[]) => {
  const xs = pts.map((p) => Math.round(p.x));
  const ys = pts.map((p) => Math.round(p.y));
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

describe(`${N}: Založit pod stěnami`, () => {
  it(`${N}/1: pět pasů, beton 14,78 m³, bednění 24,78 m², jedno Zpět vše vrátí`, () => {
    const h = house();
    const before = h.model;
    h.run('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300 });
    expect(foundation(h.model)).toHaveLength(5);
    expect(total(h).concrete).toBeCloseTo(14.775, 3);
    expect(total(h).formwork).toBeCloseTo(24.775, 3);
    expect(checkIntegrity(h.model)).toEqual([]);
    h.editor.undo();
    expect(h.model).toEqual(before);
  });

  it(`${N}/1: druhé spuštění nabídne jen stěny bez základu, příčku jen na výslovné přání`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', { walls: [{ wallId: h.middle }] });
    expect(foundation(h.model)).toHaveLength(1);
    h.run('foundation.createUnderWalls', {});
    expect(foundation(h.model)).toHaveLength(5);
    expect(() => h.run('foundation.createUnderWalls', {})).toThrow(/všechny už základ mají/);
    h.run('footing.create', { wallId: h.partitions[0] });
    expect(foundation(h.model)).toHaveLength(6);
  });

  it(`${N}/1: deska ZD1 vznikne na líci nosné vrstvy obvodu, podruhé se nezakládá`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', { walls: [{ wallId: h.middle }] });
    h.run('foundation.createUnderWalls', {});
    const slabs = Object.values(h.model.elements).filter((e) => e.category === 'slab');
    expect(slabs).toHaveLength(1);
    const outline = (slabs[0] as unknown as { outline: { x: number; y: number }[] }).outline;
    expect(box(outline)).toEqual([-315, -315, 11115, 8215]);
  });
});

describe(`${N}: vazba na stěnu`, () => {
  it(`${N}/2: stěna o 500 vedle, pas o 500 vedle, roh i T zůstanou spojené`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', {});
    const before = of(h, h.middle).axis.start.y;
    h.run('wall.move', { wallIds: [h.middle], vector: vec(0, 500) });
    expect(of(h, h.middle).axis.start.y - before).toBeCloseTo(500, 3);
    const polys = mergedOutline(strips(h));
    expect(polys).toHaveLength(1);
    expect(polys[0]?.holes).toHaveLength(2);
    // Posun východní stěny: rohy se protáhnou samy.
    const east = h.outer.find((id) => wallPlace(h.model, h.wall(id)) === 'východní');
    h.run('wall.move', { wallIds: [east], vector: vec(500, 0) });
    const moved = mergedOutline(strips(h));
    expect(moved).toHaveLength(1);
    expect(box(moved[0]?.outer ?? [])).toEqual([-465, -465, 11765, 8365]);
  });

  it(`${N}/3: zdivo 300 → 250 dá pas 550, při 150 drží nejméně 500`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', {});
    const width = () => of(h, h.middle).widths[of(h, h.middle).type.parts[1]?.id ?? ''];
    expect(width()).toBe(600);
    for (const [core, want] of [
      [250, 550],
      [150, 500],
    ]) {
      const t = h.model.wallTypes[h.wall(h.middle).typeId]!;
      const [id = ''] = h.run('wallType.create', {
        name: `Nosná ${core}`,
        layers: [
          {
            materialId: t.bands[0]!.layers.find((l) => l.function === 'core')!.materialId,
            thickness: core,
            function: 'core',
          },
        ],
        properties: { function: 'interior', loadBearing: true, isExternal: false },
      });
      h.run('wall.setType', { wallIds: [h.middle], typeId: id });
      expect(width()).toBe(want);
    }
  });

  it(`${N}/4: objem pasů v rohu = plocha sloučeného obrysu × výška`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', { walls: h.outer.slice(0, 2).map((wallId) => ({ wallId })) });
    const area = polygonsArea(mergedOutline(strips(h)));
    expect(total(h).concrete).toBeCloseTo((area * 500) / 1e9, 6);
  });

  it(`${N}/5: volný konec přesahuje o 150, konec v rohu ne`, () => {
    const h = house();
    const w = h.line(vec(20000, 0), vec(20000, 4000));
    h.run('footing.create', { wallId: w });
    expect(of(h, w).ends).toEqual({ start: 'free', end: 'free' });
    const b = box(of(h, w).bodies.at(-1)!.shape[0]!.outer);
    expect([b[1], b[3]]).toEqual([-150, 4150]);
    h.run('foundation.createUnderWalls', {});
    expect(of(h, h.outer[0]!).ends).toEqual({ start: 'joined', end: 'joined' });
  });

  it(`${N}: smazání stěny smaže pas, ručně upravený zůstane samostatný`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', {});
    h.run('footing.update', { footingIds: [of(h, h.middle).footing.id], width: 700 });
    h.run('selection.delete', { wallIds: [h.middle, h.outer[0]] });
    expect(foundation(h.model)).toHaveLength(4);
    expect(foundation(h.model).filter((s) => s.footing.place.on === 'line')).toHaveLength(1);
    expect(checkIntegrity(h.model)).toEqual([]);
  });

  it(`${N}: ruční úprava přežije posun stěny, resetManual ji zruší; pas nehýbe stěnou`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', {});
    const id = of(h, h.middle).footing.id;
    const wall = h.wall(h.middle);
    h.run('footing.update', { footingIds: [id], offset: 100, bottom: -1550 });
    expect(h.wall(h.middle)).toEqual(wall);
    h.run('wall.move', { wallIds: [h.middle], vector: vec(0, 200) });
    expect(of(h, h.middle).range.bottom).toBe(-1550);
    expect(of(h, h.middle).values.offset).toBe(100);
    h.run('footing.resetManual', { footingIds: [id] });
    expect(of(h, h.middle).range.bottom).toBe(-1300);
    expect(of(h, h.middle).footing.manual).toBeUndefined();
  });

  it(`${N}: rozdělení stěny rozdělí pas, objem se nezmění`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', {});
    const before = total(h).concrete;
    h.run('wall.split', { wallId: h.middle, point: vec(5000, 4300) });
    expect(foundation(h.model)).toHaveLength(6);
    expect(total(h).concrete).toBeCloseTo(before, 3);
    expect(checkIntegrity(h.model)).toEqual([]);
  });

  it(`${N}: Jde se stěnou vypnuté pas osamostatní na místě, zapnuté ho vrátí`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', {});
    const id = of(h, h.middle).footing.id;
    const area = polygonsArea(mergedOutline(strips(h)));
    h.run('footing.update', { footingIds: [id], followWall: false });
    expect(footingUnder(h.model, h.middle)).toBeNull();
    expect(polygonsArea(mergedOutline(strips(h)))).toBeCloseTo(area, 0);
    h.run('footing.update', { footingIds: [id], followWall: true });
    expect(footingUnder(h.model, h.middle)?.id).toBe(id);
    expect(total(h).concrete).toBeCloseTo(14.775, 3);
  });
});

describe(`${N}: dotazy`, () => {
  it(`${N}/10: foundation.excavation vrátí obrys 29,55 m² na −1300, po změně spáry novou úroveň`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', {});
    const ask = () => h.query('foundation.excavation', {}) as { kind: string; level: number; area: number }[];
    expect(ask().find((e) => e.kind === 'trench')).toMatchObject({
      level: -1300,
      area: 29.55,
      workspace: 600,
    });
    expect(ask().find((e) => e.kind === 'pit')).toMatchObject({ level: -450 });
    h.run('footing.update', { footingIds: foundation(h.model).map((s) => s.footing.id), bottom: -1500 });
    expect(ask().find((e) => e.kind === 'trench')).toMatchObject({ level: -1500, area: 29.55 });
  });

  it(`${N}: foundation.list a foundation.outline říkají totéž co výpočet`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', {});
    const list = h.query('foundation.list', {}) as {
      footings: { wallPlace: string; length: number; concrete: number }[];
      total: object;
    };
    expect(list.total).toEqual({ concrete: 14.78, formwork: 24.78 });
    expect(list.footings.map((f) => f.wallPlace).sort()).toEqual(
      ['jižní', 'severní', 'střední', 'východní', 'západní'].sort(),
    );
    expect(list.footings.find((f) => f.wallPlace === 'západní')).toMatchObject({
      length: 8230,
      concrete: 2.47,
    });
    expect(list.footings.find((f) => f.wallPlace === 'střední')).toMatchObject({ length: 11130 });
    const out = h.query('foundation.outline', {}) as { bottom: number; area: number; volume: number }[];
    expect(out.at(-1)).toMatchObject({ bottom: -1300, area: 29.55, volume: 14.78 });
  });

  it(`${N}: souhrn pro 3D Jen základy má pasy i desku a stejný beton jako okno zakládání`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', {});
    const f = foundationSummary(h.model);
    expect([f.strips, f.slabs, f.elementIds.length]).toEqual([5, 1, 6]);
    expect(f.rows).toEqual([
      { label: 'Pasy Z1', value: 14.78, unit: 'm³' },
      { label: 'Ztracené bednění', value: 24.78, unit: 'm²' },
      { label: 'Deska ZD1', value: 14.62, unit: 'm³' },
    ]);
  });
});

describe(`${N}: osa a přesah nových pasů (info box nástroje)`, () => {
  it(`${N}/5: přesah dostane jen volný konec, hodnota podle typu se nezapisuje`, () => {
    const h = house();
    h.run('footing.create', { wallId: h.middle, axis: 'center', offset: 0, extension: 150 });
    expect(footingUnder(h.model, h.middle)?.manual).toBeUndefined();
    h.editor.undo();
    h.run('footing.create', { wallId: h.middle, extension: 400 });
    expect(footingUnder(h.model, h.middle)?.manual).toEqual({ ends: [400, 400] });
    h.editor.undo();
    h.run('foundation.createUnderWalls', { extension: 400 });
    expect(footingUnder(h.model, h.middle)?.manual).toBeUndefined();
  });

  it(`${N}: osa u vnějšího líce a odsazení posunou všechny pasy ven`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', { axis: 'outer', offset: 20 });
    const x = box(
      of(
        h,
        h.outer.find((id) => wallPlace(h.model, h.model.elements[id] as never) === 'západní') ?? '',
      ).bodies.at(-1)?.shape[0]?.outer ?? [],
    );
    // Líc zdiva je −315; pas 600 má vnější hranu v líci zdiva a je o 20 mm vysunutý ven.
    expect([x[0], x[2]]).toEqual([-335, 265]);
  });
});
