// E4f / 3 (docs/STAV-nabytek-e4f.md): pracovní deska a Volná deska ve skupině se skříňkami – posun, kopie
// a smazání skupiny berou desku s sebou; deska je člen skupiny (výběr skupiny ji vybere).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, furnitureGroup } from '../testing/fixture.ts';
import { selectionOf } from '../group/copy.ts';
import { leafMembers } from '../group/members.ts';

const P = 'E4f / 3';

function kitchen() {
  const f = fixture();
  const box = { storeyId: f.storeyId, width: 600, height: 870, depth: 600 };
  const k = [0, 600].map((x) => f.run('cabinet.create', { ...box, point: vec(x, 0) })[0]!);
  const [wt] = f.run('worktop.create', { cabinetIds: k });
  const [top] = f.run('cabinet.createTop', {
    storeyId: f.storeyId,
    point: vec(2000, 0),
    width: 1200,
    depth: 600,
    elevation: 900,
  });
  return { f, k, wt: wt!, top: top! };
}

describe(`${P}: deska ve skupinách`, () => {
  it(`${P}: skupina ze skříněk vezme i jejich pracovní desku; výběr desky vezme její skříňky`, () => {
    const { f, k, wt, top } = kitchen();
    const [g] = furnitureGroup(f.run, f.line(vec(-9000, -9000), vec(-8000, -9000)), [...k, top]);
    expect(f.model.groups[g!]!.memberIds).toEqual(expect.arrayContaining([...k, wt, top]));
    const f2 = kitchen();
    const [g2] = furnitureGroup(f2.f.run, f2.f.line(vec(-9000, -9000), vec(-8000, -9000)), [f2.wt]);
    expect(f2.f.model.groups[g2!]!.memberIds).toEqual(expect.arrayContaining([...f2.k, f2.wt]));
  });

  it(`${P}: posun skupiny posune skříňky i desku jednou (deska zůstane na skříňkách)`, () => {
    const { f, k, top } = kitchen();
    const [g] = furnitureGroup(f.run, f.line(vec(-9000, -9000), vec(-8000, -9000)), [...k, top]);
    const before = k.map((id) => f.model.cabinets[id]!.position);
    // Výběr skupiny = její členové podle klíčů výběru (jako myší).
    f.run('selection.move', { ...selectionOf(f.model, leafMembers(f.model, g!)), vector: { x: 500, y: 0 } });
    expect(k.map((id) => f.model.cabinets[id]!.position.x)).toEqual(before.map((p) => p.x + 500));
    expect(f.model.cabinets[top]!.position.x).toBe(2500);
  });

  it(`${P}: kopie skupiny zkopíruje pracovní desku na nové skříňky, smazání skupiny ji smaže`, () => {
    const { f, k, wt, top } = kitchen();
    const [g] = furnitureGroup(f.run, f.line(vec(-9000, -9000), vec(-8000, -9000)), [...k, top]);
    const [g2] = f.run('group.copy', { groupId: g, vector: { x: 0, y: 3000 } });
    const copy = f.model.groups[g2!]!.memberIds;
    const wts = Object.values(f.model.worktops);
    expect(wts).toHaveLength(2);
    const w2 = wts.find((w) => w.id !== wt)!;
    expect(copy).toContain(w2.id);
    expect(w2.cabinetIds.every((id) => copy.includes(id) && !k.includes(id))).toBe(true);
    f.run('group.delete', { groupIds: [g2] });
    expect(Object.keys(f.model.worktops)).toEqual([wt]);
    expect(Object.keys(f.model.cabinets)).toEqual(expect.arrayContaining([...k, top]));
  });

  it('průchod nábytkem 2: kopie, zrcadlená i otočená kopie skříněk vezmou desku, i když sama vybraná není', () => {
    const shapes = [
      ['selection.copy', { vector: { x: 0, y: 3000 } }],
      ['selection.transform', { mirror: { a: vec(4000, 0), b: vec(4000, 1000) }, copy: true }],
      ['selection.transform', { rotate: { center: vec(5000, 0), angleDeg: 30 }, copy: true }],
    ] as const;
    for (const [name, shape] of shapes) {
      const { f, k, wt } = kitchen();
      f.run(name, { cabinetIds: k, ...shape });
      const copy = Object.values(f.model.worktops).filter((w) => w.id !== wt);
      expect(copy.map((w) => [w.mark, w.cabinetIds.length])).toEqual([['PD2', 2]]);
      expect(copy[0]!.cabinetIds.some((id) => k.includes(id))).toBe(false);
    }
    const { f, k, wt } = kitchen();
    f.run('selection.copy', { cabinetIds: [k[0]], vector: { x: 0, y: 3000 } });
    expect(Object.keys(f.model.worktops)).toEqual([wt]);
  });

  it('průchod nábytkem 2: zrcadlení skříněk na místě prohodí i přesahy jejich desky', () => {
    const { f, k, wt } = kitchen();
    f.run('worktop.update', { worktopId: wt, overhang: { left: 300 } });
    f.run('selection.transform', { cabinetIds: k, mirror: { a: vec(4000, 0), b: vec(4000, 1000) } });
    expect(f.model.worktops[wt]!.overhang).toMatchObject({ left: 0, right: 300 });
  });

  it(`${P}: otočená kopie skupiny vezme desku na kopie skříněk (tvarovač desky)`, () => {
    const { f, k, wt, top } = kitchen();
    const [g] = furnitureGroup(f.run, f.line(vec(-9000, -9000), vec(-8000, -9000)), [...k, top]);
    const [g2] = f.run('group.transform', {
      groupIds: [g],
      rotate: { center: { x: 0, y: -2000 }, angleDeg: 90 },
      copy: true,
    });
    const w2 = Object.values(f.model.worktops).find((w) => w.id !== wt)!;
    expect(w2).toBeDefined();
    expect(f.model.groups[g2!]!.memberIds).toContain(w2.id);
    expect(w2.cabinetIds.every((id) => f.model.cabinets[id]!.angle === 90)).toBe(true);
  });

  it(`${P}: skupina přibere desku, když přidaná skříňka doplní ostatní skříňky pod ní`, () => {
    const { f, k, wt, top } = kitchen();
    const [g] = furnitureGroup(f.run, f.line(vec(-9000, -9000), vec(-8000, -9000)), [k[0]!, top]);
    expect(f.model.groups[g!]!.memberIds).not.toContain(wt);
    f.run('group.setMembers', { groupId: g, add: [k[1]] });
    expect(f.model.groups[g!]!.memberIds).toEqual(expect.arrayContaining([...k, wt, top]));
    f.run('group.setMembers', { groupId: g, remove: [k[1]] });
    expect(f.model.groups[g!]!.memberIds).not.toContain(wt);
  });
});
