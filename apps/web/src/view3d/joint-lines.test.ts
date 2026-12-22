import { describe, expect, it } from 'vitest';
import { buildSample, findSample, sequentialIds, type CoveringSurface, type Model } from '@bim-light/core';
import { boxPlanes, cutSegments } from '@bim-light/core/solids-3d';
import { JOINT_OFFSET, jointSegments, surfaceJoints } from './joint-lines.ts';
import { viewSheets } from './scene-model.ts';
import { coveringJoints } from '../../../../packages/core/src/queries/covering-tiles.ts';

interface JointsRow {
  surfaceId: string;
  segments: unknown[];
}

function scene() {
  const model = buildSample(findSample('sparorez-3d')!, sequentialIds());
  const view = Object.values(model.views3d)[0]!;
  return { model, view };
}

/** Dotaz covering.joints (stejná data, jaká vidí AI). */
const query = (m: Model) => coveringJoints.run(m, {}) as JointsRow[];

const layer = <V extends { local: { layerStates?: object } }>(v: V, key: string, visible: boolean): V => ({
  ...v,
  local: { ...v.local, layerStates: { ...v.local.layerStates, [`lt-${key}`]: { visible, locked: false } } },
});

describe('3D náhled / spárořez (prvky stavby 9): spáry z covering.joints jako čáry na povrchu', () => {
  it('prvky stavby 9: počet spár na plochu = segmenty dotazu covering.joints, jedna síť na plochu', () => {
    const { model, view } = scene();
    const { sheets, joints } = viewSheets(model, view, null, null);
    // Plochy bez spár (úzké ostění menší než dlaždice) nemají síť.
    const q = query(model).filter((r) => r.segments.length > 0);
    expect(joints.length).toBe(q.length);
    for (const j of joints) {
      const row = q.find((r) => r.surfaceId === j.id)!;
      expect(j.count).toBe(row.segments.length);
      expect(j.positions.length).toBe(row.segments.length * 6);
      expect(sheets.some((s) => s.id === j.id)).toBe(true);
    }
    // Mozaika 100 × 100 v hale: tisíce dlaždic = desítky spár (osy přes celou plochu), jedna síť.
    expect(joints.reduce((n, j) => n + j.count, 0)).toBeGreaterThan(100);
  });

  it('základ 11: barva spáry z funkce grafiky (vlastní výchozí = barva spáry typu), pero z vrstvy', () => {
    const { model, view } = scene();
    const { joints } = viewSheets(model, view, null, null);
    const hall = Object.values(model.rooms).find((r) => r.name === 'Hala')!;
    const mosaic = joints.find((j) => j.roomId === hall.id)!;
    expect(mosaic.color).toBe('#8a7a60');
    expect(mosaic.pen).toBeGreaterThan(0);
  });

  it('prvky stavby 9: spáry 2 mm před lícem (před povrchem 1 mm), podlaha nahoru', () => {
    const { model, view } = scene();
    const { joints } = viewSheets(model, view, null, null);
    const hall = Object.values(model.rooms).find((r) => r.name === 'Hala')!;
    const floor = joints.find((j) => j.id === `${hall.id}/floor`)!;
    const zs = new Set(floor.positions.filter((_, i) => i % 3 === 2));
    expect(zs.size).toBe(1);
    expect([...zs][0]).toBeCloseTo(JOINT_OFFSET, 3);
  });

  it('3D náhled / spáry: skrytá vrstva Spárořez (tlačítko Spáry) = bez spár; vypnutá vrstva povrchů = bez spár', () => {
    const { model, view } = scene();
    expect(surfaceJoints(model, view, new Set(['x'])).length).toBe(0);
    const ids = new Set(viewSheets(model, view, null, null).sheets.map((s) => s.id));
    expect(surfaceJoints(model, view, ids).length).toBeGreaterThan(0);
    expect(surfaceJoints(model, layer(view, 'hatches.finish', false), ids)).toEqual([]);
  });

  it('3D náhled / ořez: kvádr a rovina řezu oříznou i spáry', () => {
    const { model, view } = scene();
    const box = { min: { x: 3000, y: 0, z: -100 }, max: { x: 6000, y: 2500, z: 3000 } };
    const { joints } = viewSheets(model, view, null, box);
    const xs = joints.flatMap((j) => j.positions.filter((_, i) => i % 3 === 0));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(3000 - 1e-6);
    expect(Math.max(...xs)).toBeLessThanOrEqual(6000 + 1e-6);
    // Pomůcka kvádru je stejná jako u hran těles.
    expect(
      cutSegments(
        [0, 0, 0, 10, 0, 0],
        boxPlanes({ min: { x: 2, y: -1, z: -1 }, max: { x: 5, y: 1, z: 1 } }).at(0)!,
      ),
    ).toEqual([2, 0, 0, 10, 0, 0]);
  });

  it('základ 23: spára po líci obloukové stěny jde po tětivách mřížky jádra, svislá zůstane úsečkou', () => {
    const s = {
      frame: {
        kind: 'cylinder',
        center: { x: 0, y: 0, z: 0 },
        radius: 3000,
        angle0: 0,
        dir: 1,
        facing: 'inward',
      },
    } as unknown as CoveringSurface;
    const arc = jointSegments(s, [{ a: { x: 0, y: 600 }, b: { x: 3000, y: 600 } }]);
    expect(arc.length / 6).toBeGreaterThan(1);
    for (let i = 0; i < arc.length; i += 3) {
      expect(Math.hypot(arc[i]!, arc[i + 1]!)).toBeCloseTo(3000 - JOINT_OFFSET, 3);
      expect(arc[i + 2]).toBeCloseTo(600, 6);
    }
    const vertical = jointSegments(s, [{ a: { x: 300, y: 0 }, b: { x: 300, y: 2000 } }]);
    expect(vertical.length).toBe(6);
  });
});
