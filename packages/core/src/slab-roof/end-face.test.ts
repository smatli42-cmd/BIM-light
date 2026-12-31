// Strop napojený na pultovou střechu, jejíž rovina protne svislé čelo stropu uvnitř vrstvy izolace (nález z praxe
// 31. 12. 2026): 3D, řez, výkaz i IFC mají stejný tvar. Čísla jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { exactCutRows } from '../section/content.ts';
import type { Slab } from '../slab/types.ts';
import { slabSolids } from '../solids-3d/slab-solids.ts';
import { fixture } from '../testing/fixture.ts';
import { ceilingMeasures, ceilingSolids } from './solids.ts';

const BOTTOM = 2641;
const TOP = BOTTOM + 13 + 350;

interface Shape {
  /** Spodní líc střechy u čela (y = 0) a sklon (°). */
  readonly ref: number;
  readonly slope: number;
  /** Střecha má dole taky desku a vatu, strop s ní má společné vrstvy (pokos). */
  readonly shared?: boolean;
  readonly outline?: readonly Vec2[];
}

/** Pultová střecha nad 6 × 5 m, okap v y = 0; strop SDK 13 + vata 350. */
function scene({ ref, slope, shared, outline }: Shape) {
  const f = fixture();
  const { storeyId } = f;
  const layersOf = (typeId: string, kind: 'slabTypes' | 'roofTypes') =>
    f.model.compositions[f.model[kind][typeId]!.compositionId]!.layers;
  const [board, , wool] = layersOf('slab-type-ceiling-attic', 'slabTypes');
  const [planks, tiles] = layersOf('roof-type-tiles-240', 'roofTypes').slice(-2);
  const plaster = { materialId: board!.materialId, thickness: 13, function: 'finish' };
  const core = { materialId: wool!.materialId, thickness: 350, function: 'core' };
  const [slabType = ''] = f.run('slabType.create', { slabFunction: 'ceiling', layers: [plaster, core] });
  const [roofType = ''] = f.run('roofType.create', {
    layers: [
      ...(shared ? [plaster, { ...core, thickness: 200 }] : []),
      { materialId: planks!.materialId, thickness: 30, function: shared ? 'finish' : 'core' },
      { materialId: tiles!.materialId, thickness: 30, function: 'finish' },
    ],
  });
  const rect = { a: vec(0, 0), b: vec(6000, 5000) };
  const roof = { storeyId, typeId: roofType, shape: 'shed', slope, refOffset: ref, overhang: 0, rect };
  const [roofId = ''] = f.run('roof.create', roof);
  const [id = ''] = f.run('slab.create', {
    ...{ storeyId, typeId: slabType, topOffset: TOP, slabFunction: 'ceiling' },
    ...(outline ? { outline } : { rect }),
  });
  f.run('slab.joinRoof', { slabId: id, roofId });
  return { f, slab: f.model.elements[id] as Slab };
}

type Scene = ReturnType<typeof scene>;

/** Nejvyšší bod 3D sítě stropu nad bodem půdorysu. */
function topIn3d({ f, slab }: Scene, p: Vec2): number {
  let best = NaN;
  for (const { mesh = [] } of slabSolids(f.model, slab, []))
    for (let i = 0; i < mesh.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = mesh.slice(i, i + 9) as number[] & { length: 9 };
      const d = (by! - cy!) * (ax! - cx!) + (cx! - bx!) * (ay! - cy!);
      if (Math.abs(d) < 1e-6) continue;
      const u = ((by! - cy!) * (p.x - cx!) + (cx! - bx!) * (p.y - cy!)) / d;
      const v = ((cy! - ay!) * (p.x - cx!) + (ax! - cx!) * (p.y - cy!)) / d;
      if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
      const z = u * az! + v * bz! + (1 - u - v) * cz!;
      if (!(z <= best)) best = z;
    }
  return best;
}

/** Vršek stropu v řezu vedeném tímtéž místem rovnoběžně s okapem. */
function topInSection({ f, slab }: Scene, p: Vec2): number {
  const [id = ''] = f.run('section.create', { start: vec(p.x - 60, p.y), end: vec(p.x + 60, p.y) });
  return exactCutRows(f.model, f.model.sections[id]!).find((r) => r.elementId === slab.id)?.top ?? NaN;
}

const tan = (deg: number) => Math.tan((deg * Math.PI) / 180);
const SHAPES: [string, Shape][] = [
  ['5°, rovina projde čelem i vrškem stropu', { ref: 2700, slope: 5 }],
  ['3°, čelo skoro celé', { ref: 2900, slope: 3 }],
  ['3° se společnými vrstvami (pokos)', { ref: 2700, slope: 3, shared: true }],
  [
    '3°, čelo šikmo k okapu',
    { ref: 2900, slope: 3, outline: [vec(0, 0), vec(6000, 600), vec(6000, 5000), vec(0, 5000)] },
  ],
];

describe('nálezy z praxe 31. 12. / seříznutá izolace stropu ve 3D jako v řezu', () => {
  it.each(SHAPES)('vršek stropu je v řezu a ve 3D stejně vysoko: %s', (_, shape) => {
    const s = scene(shape);
    for (const x of [700.3, 3010.2])
      for (const y of [120.1, 700.1, 1500.1, 3500.1]) {
        const p = vec(x, y);
        expect(topIn3d(s, p), `x ${x}, y ${y}`).toBeCloseTo(topInSection(s, p), 0);
      }
  });

  it('120 mm od čela zakryje izolace příčku, která sahá 130 mm nad spodek stropu', () => {
    const s = scene({ ref: 2900, slope: 3 });
    expect(topIn3d(s, vec(3000.2, 120))).toBeGreaterThan(BOTTOM + 130);
  });

  it('objem ve výkazu je klín pod střechou podle ručního výpočtu', () => {
    const { f, slab } = scene({ ref: 2900, slope: 3 });
    // Plná výška 363 mm bez klínu u čela: tam chybí 104 mm, dokud střecha nevystoupá na vršek stropu.
    const gap = TOP - 2900;
    const want = 6000 * (5000 * 363 - (gap * gap) / tan(3) / 2);
    expect(ceilingMeasures(f.model, slab)!.volume / 1e9).toBeCloseTo(want / 1e9, 2);
  });

  it('vrstva je z co nejméně těles a hrany ve 3D ukážou svislé čelo i šikmý vršek', () => {
    const { f, slab } = scene({ ref: 2900, slope: 3 });
    // Deska, svislá část vaty a klín nad ní.
    expect(ceilingSolids(f.model, slab)).toHaveLength(3);
    const edges = slabSolids(f.model, slab, []).flatMap((s) => s.edges ?? []);
    const lines = Array.from({ length: edges.length / 6 }, (_, i) => edges.slice(6 * i, 6 * i + 6));
    const y1 = (TOP - 2900) / tan(3);
    const has = (...want: number[]) =>
      lines.some((l) =>
        [l, [...l.slice(3), ...l.slice(0, 3)]].some((q) => q.every((v, i) => Math.abs(v - want[i]!) < 1)),
      );
    expect(has(0, 0, 2900, 6000, 0, 2900)).toBe(true);
    expect(has(0, 0, 2900, 0, y1, TOP)).toBe(true);
    // Spodní roh čela přímo na vršek: hrana, která tam není.
    expect(has(0, 0, BOTTOM, 0, y1, TOP)).toBe(false);
    // Na rovných bocích žádná vodorovná čára ve výšce dělení.
    expect(has(6000, 0, 2900, 6000, 5000, 2900)).toBe(false);
  });
});
