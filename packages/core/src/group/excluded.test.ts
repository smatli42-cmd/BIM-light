// Vyloučení prvku z instance skupiny a obnovení (skupiny-rozbor 8, Revit Exclude / Restore).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import type { Id } from '../ids/index.ts';
import { drawView } from '../view/draw-view.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { leafMembers } from './members.ts';
import { isExcluded } from './excluded.ts';

function setup() {
  const f = fixture();
  const beam = (y: number) =>
    f.run('beam.create', {
      storeyId: f.storeyId,
      role: 'beam',
      start: { x: 0, y, z: 2500 },
      end: { x: 3000, y, z: 2500 },
    })[0] as Id;
  const a = beam(0);
  const b = beam(1000);
  const [g] = f.run('group.create', { memberIds: [a, b], name: 'T1' });
  const [g2] = f.run('group.copy', { groupId: g, vector: { x: 0, y: 5000 } });
  const [b2] = leafMembers(f.model, g2 as Id).slice(1);
  return { f, a, b, g: g as Id, g2: g2 as Id, b2: b2 as Id };
}

const beamRows = (f: ReturnType<typeof fixture>) => {
  const def = Object.values(f.model.schedules).find((d) => d.source === 'beams');
  if (!def) return -1;
  const items = computeSchedule(f.model, def).rows.filter((r) => r.kind === 'item');
  return items.reduce((n, r) => n + Number(r.cells['count'] ?? 0), 0);
};

describe('skupiny-rozbor 8: vyloučit prvek z instance skupiny', () => {
  it('rozbor 8: vyloučený trám se nekreslí a nepočítá, druhá instance ho má', () => {
    const { f, b2, g2 } = setup();
    const n = beamRows(f);
    f.run('group.exclude', { groupId: g2, memberIds: [b2] });
    expect(isExcluded(f.model, b2)).toBe(true);
    const prims = drawView(f.model, f.viewId).primitives.filter((p) => p.source.elementId === b2);
    expect(prims).toHaveLength(0);
    expect(n).toBe(4);
    expect(beamRows(f)).toBe(3);
    expect(leafMembers(f.model, g2)).toContain(b2);
  });

  it('rozbor 8: vyloučení přežije přenos změny z jiné instance, obnovit vrátí prvek', () => {
    const { f, b, b2, g2 } = setup();
    f.run('group.exclude', { groupId: g2, memberIds: [b2] });
    f.run('beam.moveEnd', { beamId: b, end: 'end', point: { x: 4000, y: 1000 } });
    const ex = f.model.groups[g2]?.excluded ?? [];
    expect(ex).toHaveLength(1);
    const second = leafMembers(f.model, g2)[1] as Id;
    expect(ex).toEqual([second]);
    f.run('group.restore', { groupId: g2 });
    expect(f.model.groups[g2]?.excluded).toBeUndefined();
    expect(isExcluded(f.model, second)).toBe(false);
  });

  it('rozbor 8: vyloučit všechny prvky ani cizí prvek nejde', () => {
    const { f, a, b2, g2 } = setup();
    expect(f.editor.execute('group.exclude', { groupId: g2, memberIds: [a] }).ok).toBe(false);
    const all = leafMembers(f.model, g2);
    expect(f.editor.execute('group.exclude', { groupId: g2, memberIds: all }).ok).toBe(false);
    expect(f.editor.execute('group.exclude', { groupId: g2, memberIds: [b2] }).ok).toBe(true);
  });
});
