// E4f / 3 (docs/STAV-nabytek-e4f.md): pracovní deska a Volná deska ve skupině se skříňkami – posun, kopie
// a smazání skupiny berou desku s sebou; deska je člen skupiny (výběr skupiny ji vybere).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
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
    const [g] = f.run('group.create', { memberIds: [...k, top] });
    expect(f.model.groups[g!]!.memberIds).toEqual(expect.arrayContaining([...k, wt, top]));
    const f2 = kitchen();
    const [g2] = f2.f.run('group.create', { memberIds: [f2.wt] });
    expect(f2.f.model.groups[g2!]!.memberIds).toEqual(expect.arrayContaining([...f2.k, f2.wt]));
  });

  it(`${P}: posun skupiny posune skříňky i desku jednou (deska zůstane na skříňkách)`, () => {
    const { f, k, top } = kitchen();
    const [g] = f.run('group.create', { memberIds: [...k, top] });
    const before = k.map((id) => f.model.cabinets[id]!.position);
    // Výběr skupiny = její členové podle klíčů výběru (jako myší).
    f.run('selection.move', { ...selectionOf(f.model, leafMembers(f.model, g!)), vector: { x: 500, y: 0 } });
    expect(k.map((id) => f.model.cabinets[id]!.position.x)).toEqual(before.map((p) => p.x + 500));
    expect(f.model.cabinets[top]!.position.x).toBe(2500);
  });

  it(`${P}: kopie skupiny zkopíruje pracovní desku na nové skříňky, smazání skupiny ji smaže`, () => {
    const { f, k, wt, top } = kitchen();
    const [g] = f.run('group.create', { memberIds: [...k, top] });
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
});
