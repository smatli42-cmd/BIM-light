// Příčka, která sahá do stropu podkroví, z něj vyřízne vrstvy do své výšky (nález z praxe 31. 12. 2026).
import { describe, expect, it } from 'vitest';
import { solvedBoxes } from '../beam-box/solve.ts';
import { intersectPolys, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { SLABS_SCHEDULE } from '../schedule/defaults.ts';
import { slabCut, wallCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import { drawSection } from '../section/index.ts';
import { slabSolids } from '../solids-3d/slab-solids.ts';
import { partitionCeiling, PARTITION, type CeilingCase } from '../testing/partition-ceiling.ts';
import { solidVolume } from '../testing/reveal-fixture.ts';
import { wallGeometry } from '../wall/geometry.ts';

const P = 'nález z praxe 31. 12. / příčka ve stropu';
const { bottom, board, wool, height } = PARTITION;
const CASES: readonly CeilingCase[] = ['plain', 'joined', 'box'];
/** Řez kolmo na příčku mimo trám. */
const Y = 2500;
const across = (y = Y) =>
  sectionFrame({ points: [vec(1000, y), vec(8000, y)], direction: 'left', depth: null });
type Scene = ReturnType<typeof partitionCeiling>;

const slabShapes = (s: Scene, materialId: string, y = Y): PlanePolygon[] =>
  slabCut(s.f.model, s.slab(), across(y), null)
    .filter((p) => p.materialId === materialId)
    .flatMap((p) => p.shapes);
const wallShapes = (s: Scene, y = Y): PlanePolygon[] =>
  wallCut(s.f.model, s.f.wall(s.wallId), across(y), null).flatMap((p) => p.shapes);
/** Rozsah příčky napříč (u ve výkresu). */
function sides(s: Scene): [number, number] {
  const us = wallShapes(s).flatMap((p) => p.outer.map((q) => q.x));
  return [Math.min(...us), Math.max(...us)];
}
const inside = (shapes: readonly PlanePolygon[], u: number, z: number) =>
  polygonsArea(
    intersectPolys(shapes, [
      { outer: [vec(u - 1, z - 1), vec(u + 1, z - 1), vec(u + 1, z + 1), vec(u - 1, z + 1)], holes: [] },
    ]),
  ) > 3.9;
const volume3d = (s: Scene) => slabSolids(s.f.model, s.slab()).reduce((a, b) => a + solidVolume(b), 0) / 1e9;
function volumeListed(s: Scene): number {
  const rows = computeSchedule(s.f.model, SLABS_SCHEDULE).rows;
  return Number(rows.find((r) => r.kind === 'item')?.cells.volume);
}
/** Kolik má příčka vyříznout: půdorys × výška nad spodkem stropu (m³). */
const cut = (s: Scene, top: number) => {
  const area = wallGeometry(s.f.model, s.f.wall(s.wallId))
    .layers.flatMap((l) => l.polygons)
    .reduce((a, outer) => a + polygonsArea([{ outer, holes: [] }]), 0);
  return (area * (top - bottom)) / 1e9;
};

const setTop = (s: Scene, value: number) =>
  s.f.run('wall.setHeight', {
    wallIds: [s.wallId],
    height: { baseOffset: 0, top: { kind: 'height', value } },
  });

describe(P, () => {
  it.each(CASES)('1: vyřízne sádrokarton i vatu do své výšky, nad ní je vata v celku (%s)', (how) => {
    const s = partitionCeiling(how);
    const [u0, u1] = sides(s);
    const [gypsum, insulation] = [slabShapes(s, s.boardId), slabShapes(s, s.woolId)];
    const mid = (u0 + u1) / 2;
    expect(inside(gypsum, mid, bottom + 5)).toBe(false);
    expect(inside(insulation, mid, height - 10)).toBe(false);
    expect(inside(insulation, mid, height + 10)).toBe(true);
    expect(inside(insulation, mid, bottom + board + wool - 10)).toBe(true);
    expect(insulation).toHaveLength(1);
    for (const u of [u0 - 10, u1 + 10]) expect(inside(insulation, u, height - 10)).toBe(true);
  });

  it.each(CASES)(
    '2: příčka a strop se nekryjí, hrany příčky jsou rovné a uvnitř je jen její šrafa (%s)',
    (how) => {
      const s = partitionCeiling(how);
      const slab = [...slabShapes(s, s.boardId), ...slabShapes(s, s.woolId)];
      expect(polygonsArea(intersectPolys(wallShapes(s), slab))).toBeLessThan(1);
      const [u0, u1] = sides(s);
      const [id = ''] = s.f.run('section.create', { start: vec(1000, Y), end: vec(8000, Y) });
      const drawn = drawSection(s.f.model, id).primitives;
      const fills = drawn.flatMap((p) =>
        (p.kind === 'hatch' || p.kind === 'fill') && p.source.elementId === s.slabId ? [p.polygon] : [],
      );
      const hit = fills.filter((outer) => inside([{ outer, holes: [] }], (u0 + u1) / 2, height - 20));
      expect(hit).toEqual([]);
      // Hranu na spáře kreslí jen hranice vrstev, pohledová hrana příčky by ji zdvojila.
      const twice = drawn.filter(
        (p) =>
          p.kind === 'line' &&
          p.source.elementId === s.wallId &&
          p.source.role === 'pohledová hrana' &&
          p.points.some((q) => q.y > bottom + 1),
      );
      expect(twice).toEqual([]);
    },
  );

  it('3: rozhoduje pořadí spojování: vata nad zdivem v tabulce projde příčkou, sádrokarton ne', () => {
    const s = partitionCeiling('joined');
    const levelId = s.f.model.joinPriorities.levels.find((l) => l.name === 'Tepelná izolace')?.id;
    s.f.run('material.movePriorityLevel', { levelId, index: 0 });
    const [u0, u1] = sides(s);
    const mid = (u0 + u1) / 2;
    expect(inside(slabShapes(s, s.boardId), mid, bottom + 5)).toBe(false);
    expect(inside(slabShapes(s, s.woolId), mid, height - 10)).toBe(true);
    expect(inside(wallShapes(s), mid, height - 10)).toBe(false);
  });

  it('4: kaslík na trám se s příčkou nezmění', () => {
    const [own, plain] = [partitionCeiling('box'), partitionCeiling('box', null)];
    const spans = (s: Scene) => solvedBoxes(s.f.model).map((b) => [b.bottom, b.width, b.spans, b.caps]);
    const text = (s: Scene) => JSON.stringify(spans(s)).replaceAll(/"id":"[^"]*"/g, '');
    expect(text(own)).toBe(text(plain));
  });

  it.each(CASES)('5: posun a jiná výška výřez přepočítají v řezu, ve 3D i ve výkazu (%s)', (how) => {
    const [s, plain] = [partitionCeiling(how), partitionCeiling(how, null)];
    const free = volume3d(plain);
    expect(volumeListed(plain)).toBeCloseTo(free, 3);
    const check = () => {
      expect(volume3d(s)).toBeCloseTo(volumeListed(s), 3);
      return free - volume3d(s);
    };
    const first = check();
    if (how === 'plain') expect(first).toBeCloseTo(cut(s, height), 3);
    setTop(s, height + 100);
    const taller = check();
    expect(taller - first).toBeCloseTo(cut(s, height + 100) - cut(s, height), 1);
    const [u0, u1] = sides(s);
    expect(inside(slabShapes(s, s.woolId), (u0 + u1) / 2, height + 50)).toBe(false);
    s.f.run('wall.move', { wallIds: [s.wallId], vector: vec(1000, 0) });
    expect(inside(slabShapes(s, s.woolId), (u0 + u1) / 2, height + 50)).toBe(true);
    expect(inside(slabShapes(s, s.woolId), (u0 + u1) / 2 + 1000, height + 50)).toBe(false);
    expect(check()).toBeCloseTo(taller, 2);
    setTop(s, bottom);
    expect(check()).toBeCloseTo(0, 4);
  });

  it('příčky dokola kolem místnosti vyříznou jen sebe, strop nad místností zůstane', () => {
    const s = partitionCeiling('joined', null);
    const ring = [vec(2500, 1500), vec(6500, 1500), vec(6500, 4500), vec(2500, 4500)];
    ring.forEach((p, i) =>
      s.f.line(p, ring[(i + 1) % 4]!, { typeId: s.f.type('Příčka 125'), height: s.tall(height) }),
    );
    const free = volume3d(partitionCeiling('joined', null));
    expect(free - volume3d(s)).toBeCloseTo((14 * 0.125 * (height - bottom)) / 1000, 1);
    expect(volumeListed(s)).toBeCloseTo(volume3d(s), 3);
    expect(inside(slabShapes(s, s.boardId, 3000), 3500, bottom + 5)).toBe(true);
  });

  it('příčka přes celou tloušťku stropu ho rozdělí', () => {
    const s = partitionCeiling('joined', bottom + board + wool + 200);
    expect(slabShapes(s, s.woolId)).toHaveLength(2);
  });
});
