import { describe, expect, it } from 'vitest';
import { buildSample, findSample, roomTiling, sequentialIds } from '@bim-light/core';
import { JOINT_OFFSET } from './joint-lines.ts';
import { viewSheets } from './scene-model.ts';

const layer = <V extends { local: { layerStates?: object } }>(v: V, key: string, visible: boolean): V => ({
  ...v,
  local: { ...v.local, layerStates: { ...v.local.layerStates, [`lt-${key}`]: { visible, locked: false } } },
});

describe('3D náhled / kazetový podhled (rozhodnuti-prvky-stavby / 9)', () => {
  it('rozhodnuti-prvky-stavby / 9: rastr kazetového podhledu je ve 3D na stropní ploše, 2 mm pod ní', () => {
    const model = buildSample(findSample('povrchy-typy')!, sequentialIds());
    const view = Object.values(model.views3d)[0]!;
    const room = Object.values(model.rooms)[0]!;
    const ceiling = roomTiling(model, room).find((t) => t.surface.place === 'ceiling')!;
    const { joints } = viewSheets(model, layer(view, 'hatches.finish', true), null, null);
    const grid = joints.find((j) => j.id === `${room.id}/ceiling`)!;
    expect(grid.count).toBe(ceiling.layout.joints.length);
    const zs = new Set(grid.positions.filter((_, i) => i % 3 === 2).map((z) => Math.round(z * 1000) / 1000));
    expect(zs.size).toBe(1);
    const top = ceiling.surface.frame.kind === 'plane' ? ceiling.surface.frame.origin.z : 0;
    expect([...zs][0]).toBeCloseTo(top - JOINT_OFFSET, 3);
  });
});
