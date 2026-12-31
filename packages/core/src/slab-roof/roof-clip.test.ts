// Společné vrstvy střechy se nad napojeným stropem odříznou jen v jeho půdorysu (nálezy ze skutečného projektu
// 30. 12. 2026): nad stěnou a nad místností bez stropu zůstane celá skladba a stěna k ní dosáhne.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { roofProjection } from '../roof/section.ts';
import { effectiveFrame } from '../section/frame.ts';
import { roofSolids } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { roofSolids3d } from '../solids-3d/roof-solids.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { roofLayerStart } from './zone.ts';

const CEILING = 'slab-type-ceiling-attic';

/** Sedlová střecha 45° nad 10 × 8 m (okap y = 0 a y = 8 m, hřeben 4 m nad okapem). */
function gable() {
  const f = fixture();
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 45, refOffset: 0 },
    ...{ rect: { a: vec(0, 0), b: vec(10000, 8000) }, overhang: 0 },
  });
  return { f, roofId };
}
/** Strop se spodním lícem 2 000 v pásu x0–x1, napojený na obě roviny. */
function ceiling(f: Fixture, roofId: string, x0: number, x1: number) {
  const [id = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId: CEILING, topOffset: 2214, slabFunction: 'ceiling' },
    rect: { a: vec(x0, 3000), b: vec(x1, 5000) },
  });
  f.run('slab.joinRoof', { slabId: id, roofId });
  return id;
}
const roofOf = (f: Fixture, id: string) => f.model.elements[id] as Roof;
/** Nejvyšší bod vrstvy střechy uvnitř pásu x0–x1. */
function topIn(f: Fixture, roofId: string, layer: number, x0: number, x1: number) {
  const pieces = roofSolids(f.model, roofOf(f, roofId)).filter((s) => s.layer === layer);
  const inside = pieces.filter((s) => {
    const xs = s.top.map((p) => p.x);
    return Math.min(...xs) < x1 - 1 && Math.max(...xs) > x0 + 1;
  });
  return Math.max(...inside.flatMap((s) => s.top.map((p) => p.z)));
}

describe('nálezy z praxe 30. 12. 2026 / slab.joinRoof: střecha se odřízne jen nad stropem', () => {
  it('vedle stropu má střecha všechny vrstvy až k hřebeni, nad stropem jen krytinu s podkladem', () => {
    const { f, roofId } = gable();
    ceiling(f, roofId, 3000, 7000);
    for (const layer of [0, 1, 2]) {
      expect(topIn(f, roofId, layer, 3000, 7000)).toBeLessThan(2215);
      expect(topIn(f, roofId, layer, 0, 3000)).toBeGreaterThan(3900);
      expect(topIn(f, roofId, layer, 7000, 10000)).toBeGreaterThan(3900);
    }
    for (const layer of [3, 6]) expect(topIn(f, roofId, layer, 3000, 7000)).toBeGreaterThan(4200);
  });

  it('popis skladby: nad stropem jen zbylé vrstvy, vedle něj celá skladba', () => {
    const { f, roofId } = gable();
    ceiling(f, roofId, 3000, 7000);
    expect(roofLayerStart(f.model, roofId, 0, vec(5000, 3500))).toBe(3);
    expect(roofLayerStart(f.model, roofId, 0, vec(1500, 3500))).toBe(0);
  });

  it('boční stěna mimo obrys stropu dosáhne ke střeše stejně jako bez napojení', () => {
    const { f, roofId } = gable();
    // Tloušťka stěny jde od x = 3 000 doleva, strop začíná na jejím líci.
    const wall = f.line(vec(3000, 0), vec(3000, 8000));
    f.run('wall.attachRoof', { wallIds: [wall], roofId });
    const before = wallHeight(f.model, f.wall(wall)).top;
    ceiling(f, roofId, 3000, 7000);
    expect(wallHeight(f.model, f.wall(wall)).top).toBeCloseTo(before, 1);
    expect(topIn(f, roofId, 0, 2700, 3000)).toBeGreaterThan(3900);
  });

  it('příčka pod stropy dvou místností nenechá nad sebou pruh celé skladby', () => {
    const { f, roofId } = gable();
    const height = { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 2000 } };
    f.line(vec(5000, 0), vec(5000, 8000), { height });
    ceiling(f, roofId, 0, 4700);
    ceiling(f, roofId, 5000, 10000);
    for (const layer of [0, 1, 2]) expect(topIn(f, roofId, layer, 0, 10000)).toBeLessThan(2215);
  });

  it('strop přes celou střechu ji ořízne jako dřív, bez dělení na kusy', () => {
    const { f, roofId } = gable();
    ceiling(f, roofId, 0, 10000);
    expect(roofSolids(f.model, roofOf(f, roofId))).toHaveLength(14);
  });

  it('pohled na štít: styk vrstev nad stropem nekreslí druhou čáru (průmět roviny nemá díry)', () => {
    const { f, roofId } = gable();
    ceiling(f, roofId, 300, 9700);
    const [id = ''] = f.run('section.create', { start: vec(12000, -1000), end: vec(12000, 9000) });
    const frame = effectiveFrame(f.model.sectionPresets, f.model.sections[id]!);
    const shapes = roofProjection(f.model, roofOf(f, roofId), frame, null).flatMap((p) => p.shapes);
    expect(shapes.length).toBeGreaterThan(0);
    expect(shapes.flatMap((s) => s.holes)).toEqual([]);
  });

  it('3D: hrany rozdělené roviny vedou jen po jejím povrchu', () => {
    const { f, roofId } = gable();
    ceiling(f, roofId, 3000, 7000);
    const edges = roofSolids3d(f.model, roofOf(f, roofId)).flatMap((s) => s.edges ?? []);
    const xs = new Set(edges.flatMap((v, i) => (i % 3 === 0 ? [Math.round(v)] : [])));
    expect([...xs].every((x) => [0, 3000, 7000, 10000].includes(x))).toBe(true);
    expect(xs.has(3000)).toBe(true);
  });
});
