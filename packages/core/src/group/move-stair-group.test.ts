// Posun propojených skupin se schodištěm a zábradlím (docs/revize/2026-12-24-data-ai.md).
import { describe, expect, it } from 'vitest';
import { house, vec } from '../stair/test-house.ts';

/** Schodiště se zábradlím ve skupině a její propojená kopie 7 m vedle. */
function twoGroups() {
  const e = house();
  const stairId = e.preset('straight', { railings: 'left' });
  const [groupId = ''] = e.call<string[]>('group.create', { memberIds: [stairId], name: 'SCH1' });
  e.call('group.copy', { groupId, vector: vec(7000, 0) });
  const ids = () => [...Object.keys(e.model().stairs), ...Object.keys(e.model().railings)].sort();
  return { ...e, stairId, ids };
}

describe('revize 2026-12-24 RD-78: posun skupiny se schodištěm', () => {
  it('RD-78: posun jedné instance i s jejím zábradlím nenahradí schodiště a zábradlí v druhé', () => {
    const e = twoGroups();
    const was = e.ids();
    const other = Object.values(e.model().stairs).find((s) => s.id !== e.stairId);
    expect(was).toHaveLength(4);
    const railingIds = Object.values(e.model().railings)
      .filter((r) => JSON.stringify(r.segments).includes(e.stairId))
      .map((r) => r.id);
    expect(railingIds).toHaveLength(1);
    e.call('selection.move', { stairIds: [e.stairId], railingIds, vector: { x: 0, y: 2000, z: 0 } });
    expect(e.ids()).toEqual(was);
    expect(e.model().stairs[other?.id ?? '']).toEqual(other);
  });

  it('RD-78: posun obou instancí najednou nechá všechny členy', () => {
    const e = twoGroups();
    const was = e.ids();
    const stairIds = Object.keys(e.model().stairs);
    const points = stairIds.map((id) => e.model().stairs[id]?.points[0]);
    e.call('selection.move', {
      stairIds,
      railingIds: Object.keys(e.model().railings),
      vector: { x: 1000, y: 500, z: 0 },
    });
    expect(e.ids()).toEqual(was);
    expect(stairIds.map((id) => e.model().stairs[id]?.points[0])).toEqual(
      points.map((p) => ({ x: (p?.x ?? 0) + 1000, y: (p?.y ?? 0) + 500 })),
    );
  });

  it('RD-78: změna šířky schodiště se do druhé instance přenese dál', () => {
    const e = twoGroups();
    e.call('stair.update', { stairId: e.stairId, width: 1200 });
    expect(Object.values(e.model().stairs).map((s) => s.width)).toEqual([1200, 1200]);
  });
});
