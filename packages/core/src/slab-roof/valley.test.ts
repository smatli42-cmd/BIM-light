// Strop podkroví pod střechou s úžlabím (dům do L a do T): plocha a objem proti ručnímu výpočtu, stejné těleso
// ve výkazu, 3D i řezu – revize 2026-12-24 RV-71.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawSection } from '../section/draw.ts';
import { slabCut } from '../section/cut.ts';
import { effectiveFrame } from '../section/frame.ts';
import { signedArea } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { slabSolids } from '../solids-3d/slab-solids.ts';
import { ceilingLayers, ceilingMeasures, ceilingSolids } from './solids.ts';

const L = (...p: [number, number][]) => p.map(([x, y]) => vec(x * 1000, y * 1000));
/** Dům 12 × 12 m do L, křídla široká 6 m (hřeben 3 m nad okapem). */
const HOUSE_L = L([0, 0], [12, 0], [12, 6], [6, 6], [6, 12], [0, 12]);
/** Dům 16 × 8 m s křídlem 6 × 5 m do T (hřebeny 4 m a 3 m nad okapem). */
const HOUSE_T = L([0, 0], [5, 0], [5, -5], [11, -5], [11, 0], [16, 0], [16, 8], [0, 8]);

/** Valbová střecha 45° bez přesahu nad obrysem a strop se spodním lícem `bottom` mm nad okapem. */
function attic(outline: Vec2[], bottom: number, slab = outline, planes?: number[]) {
  const f = fixture();
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'hip', slope: 45 },
    ...{ overhang: 0, refOffset: 0, outline },
  });
  const typeId = 'slab-type-ceiling-attic';
  const comp = f.model.compositions[f.model.slabTypes[typeId]!.compositionId]!;
  const thickness = comp.layers.reduce((s, l) => s + l.thickness, 0);
  const [slabId = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId, outline: slab, topOffset: bottom + thickness },
    slabFunction: 'ceiling',
  });
  f.run('slab.joinRoof', { slabId, roofId, ...(planes && { planes }) });
  return { f, slab: f.model.elements[slabId] as Slab, thickness, comp };
}

/** Vzdálenost líce stropu od okapu (m): spodní líc k podhledu střechy (14 mm pod čárou), horní nad krokve (200 mm). */
const low = (z: number) => (z + 14 * Math.SQRT2) / 1000;
const high = (z: number) => (z - 200 * Math.SQRT2) / 1000;
const areaL = (d: number) => (12 - 2 * d) ** 2 - 6 * 6;
const areaT = (d: number) => (16 - 2 * d) * (8 - 2 * d) + (6 - 2 * d) * 5;

/** Objem 3D sítí (m³) podle znaménkových čtyřstěnů – vyjde jen u uzavřeného tělesa. */
function meshVolume(f: ReturnType<typeof fixture>, slab: Slab, holes: Vec2[][] = []): number {
  return slabSolids(f.model, slab, holes).reduce((sum, s) => {
    const m = s.mesh ?? [];
    let v = 0;
    for (let i = 0; i + 8 < m.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = m.slice(i, i + 9) as [
        ...[number, number, number, number, number, number, number, number, number],
      ];
      v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    }
    return sum + v / 1e9;
  }, 0);
}

describe('revize 12-24 RV-71: strop napojený na střechu s úžlabím', () => {
  it.each([
    ['do L', HOUSE_L, areaL],
    ['do T', HOUSE_T, areaT],
  ] as const)('revize 12-24 RV-71: dům %s natočený o 30° má strop stejně velký', (_, house, area) => {
    const [c, s] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    const turned = house.map((p) => vec(p.x * c - p.y * s, p.x * s + p.y * c));
    const [was, now] = [house, turned].map((o) => {
      const x = attic([...o], 2000);
      return ceilingMeasures(x.f.model, x.slab)!;
    });
    expect(now!.area / 1e6).toBeCloseTo(area(low(2000)), 1);
    expect(now!.area / was!.area).toBeCloseTo(1, 4);
    expect(now!.volume / was!.volume).toBeCloseTo(1, 4);
  });

  it.each([
    ['do L', HOUSE_L, areaL],
    ['do T', HOUSE_T, areaT],
  ] as const)('revize 12-24 RV-71: dům %s – podhled a objem podle ručního výpočtu', (_, house, area) => {
    const { f, slab, thickness } = attic(house, 2000);
    const got = ceilingMeasures(f.model, slab)!;
    const [a, b] = [area(low(2000)), area(high(2000 + thickness))];
    expect(got.area / 1e6).toBeCloseTo(a, 2);
    expect(got.volume / 1e9).toBeCloseTo((((a + b) / 2) * thickness) / 1000, 2);
    expect(meshVolume(f, slab)).toBeCloseTo(got.volume / 1e9, 2);
    // Každá vrstva je jedno těleso: ve 3D ani v IFC nejsou spáry mezi rovinami.
    expect(ceilingLayers(f.model, slab).map((l) => l.solids.length)).toEqual([1, 1, 1]);
  });

  it('revize 12-24 RV-71: strop zakreslený po líc zdí se prodlouží ke střeše i ve vnitřním rohu', () => {
    const inner = L([2.6, 2.6], [9.4, 2.6], [9.4, 3.4], [3.4, 3.4], [3.4, 9.4], [2.6, 9.4]);
    const { f, slab } = attic(HOUSE_L, 2000, inner);
    expect(ceilingMeasures(f.model, slab)!.area / 1e6).toBeCloseTo(areaL(low(2000)), 2);
  });

  it('revize 12-24 RV-71: strop nad hřebenem nižšího křídla zůstane jen v hlavním křídle', () => {
    const { f, slab } = attic(HOUSE_T, 3300);
    const d = low(3300);
    expect(ceilingMeasures(f.model, slab)!.area / 1e6).toBeCloseTo((16 - 2 * d) * (8 - 2 * d), 2);
  });

  it('revize 12-24 RV-71: hřeben křídla uvnitř tloušťky stropu – spodní líc bez křídla, horní s ním', () => {
    const { f, slab, thickness } = attic(HOUSE_T, 3000);
    const got = ceilingMeasures(f.model, slab)!;
    const main = (d: number) => (16 - 2 * d) * (8 - 2 * d);
    const [d0, d1] = [low(3000), high(3000 + thickness)];
    expect(d0).toBeGreaterThan(3);
    expect(got.area / 1e6).toBeCloseTo(main(d0), 2);
    // Křídlo začíná nulovou šířkou, kde odstup od okapu klesne pod 3 m, a rozšíří se až k hornímu líci.
    const wing = (((6 - 2 * d1) * 5) / 2) * ((3 - d1) / (d0 - d1));
    const want = (((main(d0) + main(d1)) / 2 + wing) * thickness) / 1000;
    expect(got.volume / 1e9).toBeCloseTo(want, 2);
    expect(meshVolume(f, slab)).toBeCloseTo(want, 2);
  });

  it('revize 12-24 RV-71: řez vedlejším křídlem ukáže strop od střechy ke střeše bez čáry uprostřed', () => {
    const { f, slab } = attic(HOUSE_L, 2000);
    const [id = ''] = f.run('section.create', { start: vec(-1000, 9000), end: vec(13000, 9000) });
    const s = f.model.sections[id]!;
    const cut = slabCut(f.model, slab, effectiveFrame(f.model.sectionPresets, s), null);
    expect(cut).toHaveLength(3);
    const pts = cut[0]!.shapes.flatMap((p) => p.outer);
    const z = Math.min(...pts.map((q) => q.y));
    const us = pts.flatMap((q) => (q.y < z + 0.01 ? [q.x] : [])).sort((a, b) => a - b);
    // Křídlo široké 6 m bez dvou odstupů od okapu.
    expect(us.at(-1)! - us[0]!).toBeCloseTo((6 - 2 * low(2000)) * 1000, 0);
    expect(cut.every((c) => c.shapes.length === 1)).toBe(true);
    expect(drawSection(f.model, id).primitives.length).toBeGreaterThan(0);
  });

  it('revize 12-24 RV-71: půdní schody ve stropu do L ubere výkaz i 3D stejně', () => {
    const { f, slab, thickness } = attic(HOUSE_L, 2000);
    const hole = L([2.5, 5.5], [3.5, 5.5], [3.5, 6.5], [2.5, 6.5]);
    const full = meshVolume(f, slab);
    expect(meshVolume(f, slab, [hole])).toBeCloseTo(full - (1 * thickness) / 1000, 3);
  });

  it('revize 12-24 RV-71: napojení jen na roviny jednoho křídla druhé křídlo neuřízne', () => {
    // Jižní rovina a severní rovina vodorovného křídla (hrana y = 6 m); svislé křídlo zůstane do svého obrysu.
    const { f, slab } = attic(HOUSE_L, 2000, HOUSE_L, [0, 2]);
    const top = ceilingLayers(f.model, slab)[0]!.bottom.flatMap((p) => p.outer.map((q) => q.y));
    expect(Math.max(...top)).toBeCloseTo(12000, 0);
    expect(ceilingMeasures(f.model, slab)!.area / 1e6).toBeGreaterThan(50);
  });

  it('revize 12-24 RV-71: strop přes okap střechu nepřečnívá, za štítem pokračuje', () => {
    const wide = L([-1, -1], [13, -1], [13, 7], [7, 7], [7, 13], [-1, 13]);
    const over = attic(HOUSE_L, 2000, wide);
    expect(ceilingMeasures(over.f.model, over.slab)!.area / 1e6).toBeCloseTo(areaL(low(2000)), 1);
    // Vodorovné křídlo má na východě štít a strop pokračuje o 2 m za něj.
    const long = L([0, 0], [14, 0], [14, 6], [6, 6], [6, 12], [0, 12]);
    const plain = attic(HOUSE_L, 2000, HOUSE_L);
    const { f, slab } = attic(HOUSE_L, 2000, long);
    for (const x of [plain, { f, slab }]) {
      const roofId = x.slab.roofJoin!.roofId;
      x.f.run('roof.setEdge', { roofId, indices: [1], kind: 'gable' });
      x.f.run('slab.joinRoof', { slabId: x.slab.id, roofId });
    }
    const area = (x: { f: typeof f; slab: Slab }) =>
      ceilingMeasures(x.f.model, x.f.model.elements[x.slab.id] as Slab)!.area / 1e6;
    expect(area({ f, slab }) - area(plain)).toBeCloseTo(2 * (6 - 2 * low(2000)), 1);
  });

  it('revize 12-24 RV-71: obyčejná valba se počítá jako dřív – obdélník oříznutý všemi rovinami', () => {
    const { f, slab, thickness } = attic(L([0, 0], [12, 0], [12, 8], [0, 8]), 2000);
    const rect = (d: number) => (12 - 2 * d) * (8 - 2 * d);
    const got = ceilingMeasures(f.model, slab)!;
    const [a, b] = [rect(low(2000)), rect(high(2000 + thickness))];
    expect(got.area / 1e6).toBeCloseTo(a, 3);
    expect(got.volume / 1e9).toBeCloseTo((((a + b) / 2) * thickness) / 1000, 2);
    const solids = ceilingSolids(f.model, slab);
    expect(solids.map((s) => s.bottom.length)).toEqual([4, 4, 4]);
    expect(Math.abs(signedArea(solids[0]!.bottom)) / 1e6).toBeCloseTo(a, 3);
  });
});
