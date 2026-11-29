// Testy skupin prvků (pravidla-interakce: Skupiny prvků [R, 2026-11-29]).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import type { Id } from '../ids/index.ts';
import { parseProject, PROJECT_MIGRATIONS, serializeProject } from '../persistence/project-file.ts';
import type { Wall } from '../wall/types.ts';
import { groupOf, instancesOf, leafMembers, topGroupOf } from './members.ts';

/** Vazba ze tří stěn (U), seskupená jako „Plná vazba V1“. */
function setup() {
  const f = fixture();
  const a = f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
  const b = f.line({ x: 0, y: 0 }, { x: 0, y: 3000 });
  const c = f.line({ x: 4000, y: 0 }, { x: 4000, y: 3000 });
  const [g] = f.run('group.create', { memberIds: [a, b, c], name: 'Plná vazba V1' });
  const walls = (gid: Id) => leafMembers(f.model, gid).map((id) => f.model.elements[id] as Wall);
  const xs = (gid: Id) => walls(gid).map((w) => Math.round(w.path.end.x - w.path.start.x));
  return { f, a, b, c, g: g as Id, walls, xs };
}

describe('pravidla-interakce / skupiny', () => {
  it('skupiny 2: Seskupit s názvem vytvoří typ a instanci, prvek ví, ve které skupině je', () => {
    const { f, a, g } = setup();
    expect(f.model.groupTypes[f.model.groups[g]?.typeId ?? '']?.name).toBe('Plná vazba V1');
    expect(groupOf(f.model, a)).toBe(g);
    expect(f.model.groups[g]?.placement).toMatchObject({ x: 2000, y: 1500, rotationDeg: 0, mirrored: false });
  });

  it('skupiny 2: přejmenovat v panelu; Zrušit skupinu nechá prvky', () => {
    const { f, a, g } = setup();
    f.run('group.rename', { groupId: g, name: 'Vazba V2' });
    expect(Object.values(f.model.groupTypes)[0]?.name).toBe('Vazba V2');
    f.run('group.ungroup', { groupIds: [g] });
    expect(f.model.groups[g]).toBeUndefined();
    expect(f.model.elements[a]).toBeDefined();
    expect(Object.keys(f.model.groupTypes)).toHaveLength(0);
  });

  it('skupiny 5: kopie propojená – změna obsahu jedné instance se projeví ve všech', () => {
    const { f, b, g, xs } = setup();
    const [g2, g3] = f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 }, count: 2 }) as Id[];
    expect(instancesOf(f.model, f.model.groups[g]!.typeId)).toHaveLength(3);
    // V první instanci se prodlouží stěna b (změna obsahu).
    f.run('wall.moveEndpoint', { wallId: b, end: 'end', point: { x: 0, y: 5000 } });
    for (const gid of [g2 as Id, g3 as Id]) {
      const lens = leafMembers(f.model, gid).map((id) => {
        const w = f.model.elements[id] as Wall;
        return Math.round(Math.hypot(w.path.end.x - w.path.start.x, w.path.end.y - w.path.start.y));
      });
      expect(lens.sort()).toEqual([3000, 4000, 5000].sort());
    }
    expect(xs(g3 as Id)).toEqual(xs(g));
  });

  it('skupiny 4: posun celé instance nezmění ostatní, jen její umístění', () => {
    const { f, g } = setup();
    const [g2] = f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 } }) as Id[];
    const before = leafMembers(f.model, g).map((id) => f.model.elements[id]);
    f.run('wall.move', { wallIds: leafMembers(f.model, g2 as Id), vector: { x: 0, y: 1000 } });
    expect(f.model.groups[g2 as Id]?.placement).toMatchObject({ x: 8000, y: 2500 });
    expect(leafMembers(f.model, g).map((id) => f.model.elements[id])).toEqual(before);
  });

  it('skupiny 5: Odpojit – další změna se do ostatních nepřenese', () => {
    const { f, g } = setup();
    const [g2] = f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 } }) as Id[];
    f.run('group.detach', { groupId: g2 });
    expect(f.model.groupTypes[f.model.groups[g2 as Id]!.typeId]?.name).toBe('Plná vazba V1-2');
    const w = leafMembers(f.model, g2 as Id)[1] as Id;
    f.run('wall.moveEndpoint', { wallId: w, end: 'end', point: { x: 6000, y: 6000 } });
    const lens = leafMembers(f.model, g).map((id) => (f.model.elements[id] as Wall).path.end.y);
    expect(Math.max(...lens)).toBe(3000);
  });

  it('skupiny 5: kopie samostatná – nový typ s pořadovým číslem, změna se nepřenese', () => {
    const { f, b, g } = setup();
    const [g2, g3] = f.run('group.copy', {
      groupId: g,
      vector: { x: 6000, y: 0 },
      count: 2,
      linked: false,
    }) as Id[];
    const name = (gid: Id) => f.model.groupTypes[f.model.groups[gid]!.typeId]?.name;
    expect([name(g2 as Id), name(g3 as Id)]).toEqual(['Plná vazba V1-2', 'Plná vazba V1-3']);
    const ids = leafMembers(f.model, g2 as Id);
    f.run('wall.moveEndpoint', { wallId: b, end: 'end', point: { x: 0, y: 5000 } });
    expect(leafMembers(f.model, g2 as Id)).toEqual(ids);
  });

  it('skupiny 4: pole 6 instancí po rozteči', () => {
    const { f, g } = setup();
    const out = f.run('group.copy', { groupId: g, vector: { x: 5000, y: 0 }, count: 6 });
    expect(out).toHaveLength(6);
    const typeId = f.model.groups[g]!.typeId;
    expect(instancesOf(f.model, typeId).map((x) => x.placement.x)).toEqual([
      2000, 7000, 12000, 17000, 22000, 27000, 32000,
    ]);
    expect(Object.values(f.model.elements).filter((e) => e.category === 'wall')).toHaveLength(21);
  });

  it('skupiny 4: smazání skupiny smaže prvky; smazané prvky skupina pustí', () => {
    const { f, a, b, c, g } = setup();
    f.run('selection.delete', { wallIds: [a] });
    expect(f.model.groups[g]?.memberIds).toEqual([b, c]);
    f.run('group.delete', { groupIds: [g] });
    expect(f.model.elements[b]).toBeUndefined();
    expect(f.model.groups[g]).toBeUndefined();
  });

  it('skupiny 6: režim Upravit skupinu – celá úprava je jeden krok Undo', () => {
    const { f, b, g } = setup();
    f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 } });
    const start = f.editor.history.length;
    const before = f.model;
    const d = f.line({ x: 0, y: 3000 }, { x: 4000, y: 3000 });
    f.run('group.setMembers', { groupId: g, add: [d] });
    f.run('wall.moveEndpoint', { wallId: b, end: 'end', point: { x: 0, y: 3500 } });
    expect(f.editor.squash(start, 'Upravit skupinu')).toBe(true);
    expect(f.editor.history.at(-1)).toBe('Upravit skupinu');
    expect(Object.values(f.model.elements)).toHaveLength(8);
    f.editor.undo();
    expect(f.model).toBe(before);
  });

  it('skupiny 6: Zrušit v režimu úprav vrátí model bez kroku Znovu', () => {
    const { f, b } = setup();
    const start = f.editor.history.length;
    const before = f.model;
    f.run('wall.moveEndpoint', { wallId: b, end: 'end', point: { x: 0, y: 3500 } });
    f.editor.rollback(start);
    expect(f.model).toBe(before);
    expect(f.editor.canRedo).toBe(false);
  });

  it('skupiny 7: prvky si nechávají stav; výkaz stěn je počítá jednotlivě', () => {
    const { f, a, g } = setup();
    f.run('wall.setProperties', { wallIds: [a], status: 'existing' });
    f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 } });
    const statuses = Object.values(f.model.elements).map((e) => e.status);
    expect(statuses.filter((s) => s === 'existing')).toHaveLength(2);
    const t = f.editor.query('schedule.table', { scheduleId: 'schedule-walls' });
    const rows = t.ok ? (t.data as { rows: { kind: string; cells: { count?: number } }[] }).rows : [];
    expect(rows.find((r) => r.kind === 'total')?.cells.count).toBe(6);
  });

  it('skupiny: vnořená skupina – klik vybere nejvyšší skupinu', () => {
    const { f, a, g } = setup();
    const d = f.line({ x: 0, y: 3000 }, { x: 4000, y: 3000 });
    const [outer] = f.run('group.create', { memberIds: [a, d], name: 'Celek' }) as Id[];
    expect(f.model.groups[outer as Id]?.memberIds).toEqual([g, d]);
    expect(topGroupOf(f.model, a)).toBe(outer);
    expect(leafMembers(f.model, outer as Id)).toHaveLength(4);
  });

  it('skupiny: uložení a načtení zachová skupiny i propojení; migrace 48 → 49', () => {
    const { f, g } = setup();
    f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 } });
    const back = parseProject(serializeProject(f.model));
    expect(back.ok && back.model.groups).toEqual(f.model.groups);
    expect(back.ok && back.model.groupTypes).toEqual(f.model.groupTypes);
    const migrated = PROJECT_MIGRATIONS[48]?.({ schemaVersion: 48 });
    expect(migrated).toMatchObject({ groups: {}, groupTypes: {} });
  });
});
