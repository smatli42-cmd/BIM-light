// Záměna typu instance a kopie skupiny na jiná podlaží (skupiny-rozbor 14, 16).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import type { Id } from '../ids/index.ts';
import type { Wall } from '../wall/types.ts';
import { instancesOf, leafMembers } from './members.ts';

const len = (w: Wall) => Math.round(Math.hypot(w.path.end.x - w.path.start.x, w.path.end.y - w.path.start.y));

describe('skupiny-rozbor 14: záměna typu instance', () => {
  it('rozbor 14: instance typu A dostane obsah typu B ve svém počátku a je propojená s B', () => {
    const f = fixture();
    const a = f.line({ x: 0, y: 0 }, { x: 3000, y: 0 });
    const b = f.line({ x: 0, y: 5000 }, { x: 5000, y: 5000 });
    const [ga] = f.run('group.create', { memberIds: [a], name: 'A' });
    const [gb, tb] = f.run('group.create', { memberIds: [b], name: 'B' });
    f.run('group.setType', { groupId: ga, typeId: tb });
    const g = f.model.groups[ga as Id]!;
    expect(g.typeId).toBe(tb);
    expect(instancesOf(f.model, tb as Id)).toHaveLength(2);
    expect(len(f.model.elements[leafMembers(f.model, ga as Id)[0] as Id] as Wall)).toBe(5000);
    expect(Math.round(g.placement.x)).toBe(1500);
    expect(f.model.groups[gb as Id]).toBeTruthy();
  });
});

describe('skupiny-rozbor 16: kopie skupiny na jiná podlaží', () => {
  it('rozbor 16: kopie na 2.NP patří podlaží, výška vůči podlaží stejná, změna se přenáší mezi podlažími', () => {
    const f = fixture();
    const [s2] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const w = f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
    const [g] = f.run('group.create', { memberIds: [w], name: 'Byt' });
    const [g2] = f.run('group.copyToStoreys', { groupId: g, storeyIds: [s2] });
    const copy = f.model.elements[leafMembers(f.model, g2 as Id)[0] as Id] as Wall;
    expect(copy.storeyId).toBe(s2);
    expect(copy.height.baseStoreyId).toBe(s2);
    expect(copy.height.baseOffset).toBe(f.wall(w).height.baseOffset);
    expect([copy.path.start, copy.path.end].map((p) => Math.round(p.x))).toEqual([0, 4000]);
    f.run('wall.moveEndpoint', { wallId: w, end: 'end', point: { x: 6000, y: 0 } });
    const after = f.model.elements[leafMembers(f.model, g2 as Id)[0] as Id] as Wall;
    expect(after.storeyId).toBe(s2);
    expect(len(after)).toBe(6000);
    expect(f.model.groups[g2 as Id]?.typeId).toBe(f.model.groups[g as Id]?.typeId);
  });

  it('rozbor 16: na stejné podlaží kopie nejde', () => {
    const f = fixture();
    const [g] = f.run('group.create', { memberIds: [f.line({ x: 0, y: 0 }, { x: 4000, y: 0 })] });
    expect(f.editor.execute('group.copyToStoreys', { groupId: g, storeyIds: [f.storeyId] }).ok).toBe(false);
  });
});
