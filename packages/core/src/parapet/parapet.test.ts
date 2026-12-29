import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { slabCut, wallCut } from '../section/cut.ts';
import { drawSection } from '../section/draw.ts';
import { sectionFrame } from '../section/frame.ts';
import { getSlab } from '../slab/queries.ts';
import { fixture } from '../testing/fixture.ts';
import { copingShape } from './coping.ts';
import { membraneLayer, parapetEdges } from './find.ts';
import { parapetRoof } from './recipe.ts';

const N = 'STAV-plocha-strecha P2';

function scene(parapet = 1000) {
  const f = fixture();
  const r = parapetRoof(f, parapet);
  return { f, r, slab: () => getSlab(f.model, r.slabId) };
}

/** Řez přes vpusti (y = 4000) napříč západní i východní atikou; u = x + U. */
const U = 1500;
const frame = () =>
  sectionFrame({ points: [vec(-1500, 4000), vec(13500, 4000)], direction: 'left', depth: null });

describe(`${N} 1: atika = stěna, napojení střechy je uložený vztah`, () => {
  it(`${N} 1: hrany střechy navázané na vnitřní líc atiky, posun atiky posune hranu`, () => {
    const { f, r, slab } = scene();
    expect(
      slab()
        .outline.map((p) => [p.x, p.y])
        .sort(),
    ).toEqual(
      [
        [0, 0],
        [12000, 0],
        [12000, 8000],
        [0, 8000],
      ].sort(),
    );
    const edges = parapetEdges(f.model, slab());
    expect(edges).toHaveLength(4);
    expect(new Set(edges.map((e) => e.wall.id))).toEqual(new Set(r.wallIds));
    // Atika 1000 nad podlažím Střecha (+3,300) → koruna +4,300; povrch nejvýš +3,720 + 80 (roh 4 000 × 2 %).
    expect(Math.max(...edges.map((e) => e.wallTop))).toBeCloseTo(4300);
    expect(Math.max(...edges.map((e) => e.surfaceTop))).toBeCloseTo(3800);
    const east = r.wallIds.find((id) => f.wall(id).path.start.x > 11000 && f.wall(id).path.end.x > 11000)!;
    f.run('wall.move', { wallIds: [east], vector: vec(500, 0) });
    expect(Math.max(...slab().outline.map((p) => p.x))).toBeCloseTo(12500);
  });
});

describe(`${N} 2: vytažení hydroizolace po líci atiky`, () => {
  it(`${N} 2: v řezu svislý pás hydroizolace do povrch + 150, upturn 300 → 300`, () => {
    const { f, r, slab } = scene();
    const m = membraneLayer(f.model, slab());
    expect(m).toBe(3);
    const membrane = f.model.compositions[f.model.slabTypes[r.typeId]!.compositionId]!.layers[m]!;
    const strips = () =>
      slabCut(f.model, slab(), frame(), null).filter(
        (p) =>
          p.materialId === membrane.materialId && p.shapes.every((s) => s.outer.every((q) => q.x < U + 100)),
      );
    // Západní hrana x = 0: povrch tam (vzdálenost 3 000 od vpusti) +3,720 + 60 = +3,780.
    const top = () => Math.max(...strips().flatMap((p) => p.shapes.flatMap((s) => s.outer.map((q) => q.y))));
    expect(top()).toBeCloseTo(3780 + 150);
    expect(
      Math.max(...strips().flatMap((p) => p.shapes.flatMap((s) => s.outer.map((q) => q.x)))),
    ).toBeCloseTo(U + 10);
    f.run('slabType.update', { typeId: r.typeId, upturn: 300 });
    expect(top()).toBeCloseTo(3780 + 300);
  });
});

describe(`${N} 3: oplechování koruny`, () => {
  it(`${N} 3: přesahy 50 / 50, spád 3° do střechy, okapní nosy 40 mm; null zruší`, () => {
    const { f, r } = scene();
    const west = r.wallIds.find((id) => f.wall(id).path.start.x < 0.5 && f.wall(id).path.end.x < 0.5)!;
    f.run('wall.setCoping', { wallIds: [west], coping: {} });
    const c = f.wall(west).coping!;
    expect([c.outside, c.inside, c.slope]).toEqual([50, 50, 3]);
    expect(f.model.materials[c.materialId]?.name).toBe('Ocel');
    const s = copingShape(f.model, f.wall(west))!;
    // Vnější hrana o (300 + 50) × tan 3° výš než líc, vnitřní o 50 × tan 3° níž.
    const tan = Math.tan((3 * Math.PI) / 180);
    expect(s.outerTop).toBeCloseTo(4300 + 350 * tan + 1, 0);
    expect(s.innerTop).toBeCloseTo(4300 - 50 * tan + 1, 0);
    const cut = wallCut(f.model, f.wall(west), frame(), null).filter((p) => p.materialId === c.materialId);
    expect(cut).toHaveLength(1);
    const pts = cut[0]!.shapes.flatMap((sh) => sh.outer);
    // Řez jde zleva doprava: vnější líc atiky x = −300, přesah −350, vnitřní přesah +50.
    expect(Math.min(...pts.map((p) => p.x))).toBeCloseTo(U - 350);
    expect(Math.max(...pts.map((p) => p.x))).toBeCloseTo(U + 50);
    expect(Math.min(...pts.map((p) => p.y))).toBeCloseTo(4300 - 50 * tan - 40);
    // Plocha ≈ deska 400 × 1 + dva nosy 40 × 1.
    expect(polygonsArea(cut[0]!.shapes)).toBeCloseTo(400 + 80, -1);
    f.run('wall.setCoping', { wallIds: [west], coping: null });
    expect(f.wall(west).coping).toBeUndefined();
  });
});

describe(`${N} 3: oplechování jen přímé stěny s rovnými líci (kontrola rozdílu)`, () => {
  it(`${N} 3: lichoběžníková stěna oplechování odmítne, hrana na dvou stěnách za sebou má atiku na obou`, () => {
    const { f, r } = scene();
    const west = r.wallIds.find((id) => f.wall(id).path.start.x < 0.5 && f.wall(id).path.end.x < 0.5)!;
    f.run('wall.setTaper', { wallId: west, thicknessStart: 300, thicknessEnd: 400 });
    expect(f.editor.execute('wall.setCoping', { wallIds: [west], coping: {} }).ok).toBe(false);
    const g = fixture();
    const q = parapetRoof(g);
    const south = q.wallIds.find((id) => g.wall(id).path.start.y < 0.5 && g.wall(id).path.end.y < 0.5)!;
    g.run('wall.split', { wallId: south, point: vec(6000, -150) });
    const slab = getSlab(g.model, q.slabId);
    const southWalls = parapetEdges(g.model, slab).filter((e) => e.a.y < 1 && e.b.y < 1);
    expect(new Set(southWalls.map((e) => e.wall.id)).size).toBe(2);
  });
});

describe('zkušební stavby 6-5: pohled kreslí oplechování atiky jako řez, půdorys a 3D', () => {
  const south = (f: ReturnType<typeof fixture>) => {
    const s = Object.values(f.model.sections).find((x) => x.name === 'Jižní')!;
    const pts = drawSection(f.model, s.id).primitives.flatMap((p) =>
      p.kind === 'line' && f.model.elements[p.source.elementId ?? ''] ? [...p.points] : [],
    );
    return { u: pts.map((p) => p.x), z: pts.map((p) => p.y), pts };
  };

  it('plech přesahuje atiku o 50 mm na obě strany a nahoře má výšku vnější hrany', () => {
    const { f, r } = scene();
    const bare = south(f);
    const width = (v: { u: number[] }) => Math.max(...v.u) - Math.min(...v.u);
    f.run('wall.setCoping', { wallIds: r.wallIds, coping: {} });
    const wall = f.wall(r.wallIds[0]!);
    const top = copingShape(f.model, wall)!.outerTop;
    const after = south(f);
    expect(after.z.some((z) => Math.abs(z - top) < 0.1)).toBe(true);
    expect(bare.z.some((z) => Math.abs(z - top) < 0.1)).toBe(false);
    // Koruna zdi (+4,300) je za okapním nosem: vodorovná čára na ní nezbude.
    expect(after.pts.filter((p) => Math.abs(p.y - 4300) < 0.1)).toEqual([]);
    expect(width(after)).toBeGreaterThanOrEqual(width(bare));
  });
});
