// AI scénář podkroví (návrh podhledů P10): podhled po šikminách, předstěna a zlomy jen JSON voláními nástrojů.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Attic {
  path: string;
  angles: number[];
  kneeHeights: number[];
  depth: number | null;
  joints: { flat: number; knee: number };
  kneeJoint: string;
}
interface Quantity {
  kind: string;
  text: string;
  length?: number;
}

describe('AI scénář: podhled v podkroví', () => {
  it('navrh-podhledy P10: podhled pod kleštinami, předstěna, stínová spára a zlomy ve výměrách', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    const wallIds = ai.call<string[]>('wall.rectangle', {
      ...{ storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 5200, y: 7000 } },
    });
    const [roofId] = ai.call<string[]>('roof.create', {
      ...{ storeyId, typeId: 'roof-type-cold-160', shape: 'gable', slope: 40, refOffset: 1300 },
      rect: { a: { x: -300, y: -300 }, b: { x: 5500, y: 7300 } },
    });
    ai.call('wall.attachRoof', { wallIds, roofId });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 2600, y: 3500 } });
    const [ceilingId] = ai.call<string[]>('ceiling.create', { roomId, clearHeight: 2450, attic: 'collar' });
    const attic = () => ai.call<{ attic: Attic }>('ceiling.get', { ceilingId }).attic;
    const before = attic();
    expect(before).toMatchObject({ path: 'collar', angles: [40], depth: null, kneeJoint: 'flex' });
    expect(before.joints.flat).toBeCloseTo(before.joints.knee, 0);

    const fronts = ai.call<string[]>('ceiling.setAttic', { ceilingId, path: 'front', kneeJoint: 'shadow' });
    expect(fronts).toHaveLength(2);
    const after = attic();
    expect(after).toMatchObject({ path: 'front', depth: 600, kneeJoint: 'shadow' });
    expect(must(after.kneeHeights[0])).toBeGreaterThan(must(before.kneeHeights[0]) + 400);
    const rows = ai.call<Quantity[]>('ceiling.quantities', { ceilingId }).filter((q) => q.kind === 'joint');
    expect(rows.map((q) => q.text)).toEqual([
      'Zlom šikmina a strop, pružný roh',
      'Zlom šikmina a kolínko, stínová spára',
    ]);

    ai.call('ceiling.setAttic', { ceilingId, path: 'off' });
    expect(attic()).toBeUndefined();
  });
});
