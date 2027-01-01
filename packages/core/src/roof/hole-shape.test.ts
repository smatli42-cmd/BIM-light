// Nález ze skutečného projektu (vydání 5, bod 6b): výřez ve střeše ve tvaru T se vyřízl se šikmými boky (platil jeho
// konvexní obal). Čeká se přesný obrys ve všech výstupech a založení výřezu příkazem. Střecha je vymyšlená.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { roofPlaneAreas } from '../roof-edge/report.ts';
import { sectionContent } from '../section/content.ts';
import { roofSolids3d } from '../solids-3d/roof-solids.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { signedArea } from '../slab/geometry.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { holeShape } from './hole-shape.ts';
import { roofHoleRims } from './hole-rims.ts';
import { roofSolidsCut } from './solids.ts';
import type { Roof } from './types.ts';

const P = 'nálezy z praxe 1. 1. 2027 / 6b';

/** T: příčník 3000 × 800 dole, dřík 1000 × 1200 nad ním (plocha 3,6 m², obal 4,8 m²). */
const T = [
  [4000, 1500],
  [7000, 1500],
  [7000, 2300],
  [6000, 2300],
  [6000, 3500],
  [5000, 3500],
  [5000, 2300],
  [4000, 2300],
].map(([x, y]) => vec(x!, y!));
const AREA = 3.6e6;
const L = [T[0]!, T[1]!, T[2]!, T[3]!, T[4]!, vec(4000, 3500)];

function scene(outline: readonly Vec2[] | null = T) {
  const f = fixture();
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 30, refOffset: 0 },
    ...{ rect: { a: vec(0, 0), b: vec(12000, 9000) }, overhang: 0 },
  });
  const hole =
    outline && f.run('slabOpening.create', { storeyId: f.storeyId, slabIds: [roofId], outline })[0];
  return { f, hole, roof: f.model.elements[roofId] as Roof };
}
const plan = (pts: readonly Vec2[]) => Math.abs(signedArea(pts));
const inside = [vec(4200, 1700), vec(6800, 2200), vec(5500, 3300), vec(5500, 2300)];
const beside = [vec(4500, 2600), vec(6500, 2600), vec(4900, 3400), vec(6100, 2400)];

describe(`${P}: výřez ve střeše má přesný obrys`, () => {
  it.each([
    ['T', T],
    ['T po směru hodin', [...T].reverse()],
    ['L', L],
  ])('obrys %s se rozdělí na konvexní kusy se stejnou plochou', (_n, outline) => {
    const s = holeShape(outline)!;
    expect(s.outline).toHaveLength(outline.length);
    expect(s.parts.length).toBeGreaterThan(1);
    expect(s.parts.reduce((a, p) => a + signedArea(p), 0)).toBeCloseTo(plan(outline), 0);
  });

  it('tělesa každé vrstvy: uvnitř obrysu nic, vedle dříku střecha zůstane', () => {
    const { f, roof } = scene();
    const [cut, whole] = [roofSolidsCut(f.model, roof), roofSolidsCut(scene(null).f.model, roof)];
    for (const layer of new Set(whole.map((s) => s.layer))) {
      const own = cut.filter((s) => s.layer === layer);
      const at = (q: Vec2) => own.filter((s) => pointInPolygon(q, s.top)).length;
      expect(inside.map(at)).toEqual([0, 0, 0, 0]);
      expect(beside.map(at)).toEqual([1, 1, 1, 1]);
      const sum = (list: typeof whole) =>
        list.filter((s) => s.layer === layer).reduce((a, s) => a + plan(s.top), 0);
      expect(sum(whole) - sum(cut)).toBeCloseTo(AREA, -1);
    }
  });

  it('3D: objem ubude přesně o obrys, hrany výřezu jdou po jeho 8 stranách', () => {
    const { f, roof } = scene();
    expect(roofHoleRims(f.model, roof).map((r) => r.top.map((p) => [p.x, p.y]))).toEqual([
      T.map((p) => [p.x, p.y]),
    ]);
    expect(roofSolids3d(f.model, roof).length).toBeGreaterThan(0);
  });

  it('půdorys kreslí 8 stran obrysu', () => {
    const { f } = scene();
    const lines = drawView(f.model, f.viewId).primitives.filter((p) => p.source.role === 'otvor ve střeše');
    const ends = new Set(
      lines.flatMap((l) =>
        l.kind === 'line' ? l.points.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`) : [],
      ),
    );
    for (const p of T) expect(ends).toContain(`${p.x},${p.y}`);
  });

  it('řez přes dřík má mezeru 1000 mm, přes příčník 3000 mm', () => {
    const { f, roof } = scene();
    const gap = (y: number) => {
      const [id] = f.run('section.create', { points: [vec(-500, y), vec(12500, y)] });
      const row = sectionContent(f.model, f.model.sections[id!]!).cut.find((c) => c.elementId === roof.id)!;
      const tiles = row.pieces.filter((p) => p.materialId === row.materialIds.at(-1)!);
      const us = tiles.map((p) => [p.u0, p.u1]).sort((a, b) => a[0]! - b[0]!);
      return us.at(-1)![0]! - us[0]![1]!;
    };
    expect(gap(3000)).toBeCloseTo(1000, 0);
    expect(gap(2000)).toBeCloseTo(3000, 0);
  });

  it('výkaz: plocha roviny je menší o plochu výřezu ve sklonu', () => {
    const area = (s: ReturnType<typeof scene>) =>
      roofPlaneAreas(s.f.model, s.roof).reduce((a, p) => a + p.area, 0);
    expect(area(scene(null)) - area(scene())).toBeCloseTo(3.6 / Math.cos(Math.PI / 6), 3);
  });
});

describe(`${P}: výřez do střechy založí příkaz`, () => {
  it('slabIds bere střechu; obrys mimo ni a neznámé id odmítne srozumitelně', () => {
    const { f, hole, roof } = scene();
    expect(f.model.slabOpenings[hole!]).toMatchObject({ hostIds: [roof.id], outline: T });
    const run = (p: object) => {
      const r = f.editor.execute('slabOpening.create', { storeyId: f.storeyId, ...p });
      return r.ok ? '' : r.error.message;
    };
    const away = { a: vec(20000, 0), b: vec(21000, 1000) };
    expect(run({ slabIds: [roof.id], rect: away })).toContain('Střecha');
    expect(run({ slabIds: ['neni'], rect: away })).toContain('neexistuje');
    // Bez slabIds se střecha sama neřeže, hláška poradí.
    expect(run({ rect: { a: vec(1000, 1000), b: vec(2000, 2000) } })).toContain('slabIds');
  });

  it('zpět výřez zruší a střecha je zase celá', () => {
    const { f, roof } = scene();
    f.editor.undo();
    expect(Object.values(f.model.slabOpenings)).toEqual([]);
    expect(roofHoleRims(f.model, roof)).toEqual([]);
  });
});
