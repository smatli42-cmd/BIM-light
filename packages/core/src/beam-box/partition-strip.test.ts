// Příčka kolmo na kaslík v klesající šikmině (nález z praxe 1. 1. 2027): mezi koncem rovného stropu a čelem kaslíku v ní
// zůstával kus vaty střechy se silným obrysem. Čísla jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { intersectPolys, polygonsArea } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { roofCut } from '../roof/section.ts';
import { roofSolids, solidTriangles, type RoofSolid } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { buildSample } from '../samples/index.ts';
import { BEAM_BOX_SCENE } from '../samples/scenes-kaslik.ts';
import { wallCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import type { Wall } from '../wall/types.ts';
import { solvedBoxes } from './solve.ts';

const P = 'nález z praxe 1. 1. / příčka u kaslíku';
/** Osa příčky, výška nad podlahou a čelo kaslíku (150/2 + 10 + 14 od osy trámu). */
const X = 2500;
const TOP = 3130;
const FACE = 1249;

function scene(upTo: 'ceiling' | 'slope', wall: { from: number; top: number } | null) {
  const newId = sequentialIds();
  const e = new Editor(buildSample(BEAM_BOX_SCENE, newId), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: unknown) => {
    const r = e.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  };
  run('beamBox.update', { beamBoxIds: [solvedBoxes(e.model)[0]?.box.id], upToLeft: upTo });
  const old = new Set(Object.keys(e.model.elements));
  const storeyId = Object.keys(e.model.storeys)[0] ?? '';
  const typeId = Object.values(e.model.wallTypes).find((t) => t.name === 'Příčka 125')?.id;
  const lv = Object.values(e.model.elements).find((x): x is Wall => x.category === 'wall')?.storeyId;
  if (wall)
    run('wall.create', {
      ...{ storeyId: lv ?? storeyId, typeId, autoConnect: false },
      path: { kind: 'line', start: vec(X, wall.from), end: vec(X, 6500) },
      height: {
        ...{ baseStoreyId: lv ?? storeyId, baseOffset: 0 },
        top: { kind: 'height', value: wall.top },
      },
    });
  const own = Object.values(e.model.elements).find((x): x is Wall => x.category === 'wall' && !old.has(x.id));
  const roof = Object.values(e.model.elements).find((x): x is Roof => x.category === 'roof')!;
  return { e, run, own, roof };
}
type Scene = ReturnType<typeof scene>;
/** Řez podél příčky, u = vzdálenost od okapu. */
const along = (x = X) => sectionFrame({ points: [vec(x, 0), vec(x, 6000)], direction: 'left', depth: null });
const roofShapes = ({ e, roof }: Scene, x = X) =>
  roofCut(e.model, roof, along(x), null).flatMap((p) => p.shapes);
const wallShapes = ({ e, own }: Scene) => wallCut(e.model, own!, along(), null).flatMap((p) => p.shapes);
const box = (u0: number, z0: number, u1: number, z1: number) => [
  { outer: [vec(u0, z0), vec(u1, z0), vec(u1, z1), vec(u0, z1)], holes: [] },
];
const bodyVolume = (s: RoofSolid) =>
  solidTriangles(s).reduce(
    (v, [p, q, r]) =>
      v + (p.x * (q.y * r.z - q.z * r.y) - p.y * (q.x * r.z - q.z * r.x) + p.z * (q.x * r.y - q.y * r.x)) / 6,
    0,
  );
/** Objem vrstev střechy ve 3D (m³), stejná tělesa bere i IFC. */
const volume = ({ e, roof }: Scene) =>
  roofSolids(e.model, roof).reduce((a, b) => a + Math.abs(bodyVolume(b)), 0) / 1e9;

describe(P, () => {
  it.each(['ceiling', 'slope'] as const)('vyřízne i vrstvy střechy mezi stropem a čelem (%s)', (upTo) => {
    const [s, plain] = [scene(upTo, { from: FACE, top: TOP }), scene(upTo, null)];
    expect(polygonsArea(intersectPolys(wallShapes(s), roofShapes(s)))).toBeLessThan(5);
    // Bez příčky v tom místě vata je, nad příčkou a vedle ní zůstane.
    const spot = box(FACE + 20, TOP - 60, FACE + 200, TOP - 10);
    expect(polygonsArea(intersectPolys(spot, roofShapes(plain)))).toBeGreaterThan(8000);
    for (const [shapes, at] of [
      [roofShapes(s), box(FACE + 20, TOP + 10, FACE + 200, TOP + 60)],
      [roofShapes(s, X + 200), spot],
    ] as const)
      expect(polygonsArea(intersectPolys(at, shapes))).toBeGreaterThan(8000);
    // 3D (IFC) ubere totéž co řez × tloušťka příčky.
    const gone = polygonsArea(roofShapes(plain)) - polygonsArea(roofShapes(s));
    expect(gone).toBeGreaterThan(20000);
    expect(volume(plain) - volume(s)).toBeCloseTo((gone * 125) / 1e9, 4);
  });

  it('nižší příčka ani příčka připojená ke střeše vrstvy střechy nezmění', () => {
    const was = volume(scene('ceiling', null));
    expect(volume(scene('ceiling', { from: FACE, top: 2990 }))).toBeCloseTo(was, 6);
    const s = scene('ceiling', { from: FACE, top: TOP });
    s.run('wall.attachRoof', { wallIds: [s.own!.id], roofId: s.roof.id });
    expect(volume(s)).toBeCloseTo(was, 6);
  });

  it('rozhoduje pořadí spojování: izolace nad zdivem v tabulce příčkou projde', () => {
    const s = scene('ceiling', { from: FACE, top: TOP });
    const before = volume(s);
    const levelId = s.e.model.joinPriorities.levels.find((l) => l.name === 'Tepelná izolace')?.id;
    s.run('material.movePriorityLevel', { levelId, index: 0 });
    expect(volume(s)).toBeGreaterThan(before + 0.001);
  });
});
