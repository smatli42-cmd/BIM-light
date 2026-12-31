// Zábradlí jako člen skupiny (návrhy 30. 12., A20).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { railingGeometry } from '../railing/geometry.ts';
import { fixture } from '../testing/fixture.ts';
import { drawnSince } from './drawn.ts';
import { leafMembers } from './members.ts';

/** Pět podlaží po 3 m; balkon 2,6 × 1,5 m ve 2.NP: dvě stěny a volné zábradlí. */
function balcony() {
  const f = fixture();
  const storeys = [2, 3, 4, 5].map(
    (n) => f.run('storey.create', { name: `${n}.NP`, elevation: (n - 1) * 3000, height: 3000 })[0] as Id,
  );
  const wall = (a: ReturnType<typeof vec>, b: ReturnType<typeof vec>) =>
    f.run('wall.create', {
      storeyId: storeys[0],
      typeId: Object.keys(f.model.wallTypes)[0],
      path: { kind: 'line', start: a, end: b },
    })[0] as Id;
  const walls = [wall(vec(0, 0), vec(0, 1500)), wall(vec(2600, 0), vec(2600, 1500))];
  const [railing] = f.run('railing.create', {
    storeyId: storeys[0],
    segments: [{ kind: 'free', points: [vec(0, 1500), vec(2600, 1500)] }],
  });
  const railings = () => Object.values(f.model.railings);
  return { f, storeys, walls, railing: railing as Id, railings };
}

function slab(f: ReturnType<typeof fixture>, x: number) {
  const typeId = Object.keys(f.model.slabTypes)[0];
  const rect = { a: vec(x, 0), b: vec(x + 3000, 2000) };
  return f.run('slab.create', { storeyId: f.storeyId, typeId, rect, topOffset: 0 })[0] as Id;
}

const onEdge = (f: ReturnType<typeof fixture>, slabId: Id) =>
  f.run('railing.create', {
    storeyId: f.storeyId,
    segments: [{ kind: 'slab-edge', slabId, from: 0, to: 1 }],
  })[0] as Id;

describe('návrhy 12-30 / A20: zábradlí ve skupině', () => {
  it('návrhy 12-30 / A20: balkon se zábradlím – kopie na 3.–5.NP ho mají ve správné výšce, změna platí ve všech', () => {
    const { f, storeys, walls, railing, railings } = balcony();
    const [g] = f.run('group.create', { memberIds: [...walls, railing], name: 'Balkon' });
    f.run('group.copyToStoreys', { groupId: g, storeyIds: storeys.slice(1) });
    const levels = () =>
      railings().map((r) => {
        const geo = railingGeometry(f.model, r);
        return typeof geo === 'string' ? geo : [r.storeyId, geo.path[0]?.x, geo.path[0]?.y, geo.path[0]?.z];
      });
    const want = storeys.map((id, i) => [id, 0, 1500, 3000 * (i + 1)]);
    expect(levels()).toEqual(want);
    const r = f.editor.execute('railing.update', { railingId: railing, height: 1150 });
    expect(r.ok && (r.notes ?? [])).toEqual([]);
    expect(railings().map((r) => r.height)).toEqual([1150, 1150, 1150, 1150]);
    expect([...levels()].sort()).toEqual([...want].sort());
    expect(checkIntegrity(f.model)).toEqual([]);
    f.editor.undo();
    expect(railings().every((r) => r.height !== 1150)).toBe(true);
  });

  it('návrhy 12-30 / A20: zrušení skupiny zábradlí nechá, smazání skupiny ho smaže', () => {
    const { f, walls, railing, railings } = balcony();
    const group = () => f.run('group.create', { memberIds: [...walls, railing] })[0];
    f.run('group.ungroup', { groupIds: [group()] });
    expect(railings()).toHaveLength(1);
    f.run('group.delete', { groupIds: [group()] });
    expect(railings()).toHaveLength(0);
  });

  it('návrhy 12-30 / A20: posun a otočení skupiny vezmou zábradlí s sebou', () => {
    const { f, walls, railing } = balcony();
    const [g] = f.run('group.create', { memberIds: [...walls, railing] });
    const ends = () => f.model.railings[railing]?.segments[0];
    f.run('selection.move', { wallIds: walls, railingIds: [railing], vector: vec(1000, 0) });
    expect(ends()).toEqual({ kind: 'free', points: [vec(1000, 1500), vec(3600, 1500)] });
    f.run('group.transform', { groupIds: [g], rotate: { center: vec(0, 0), angleDeg: 90 } });
    const s = ends();
    const p = s?.kind === 'free' ? s.points[0] : undefined;
    expect(p?.x).toBeCloseTo(-1500);
    expect(p?.y).toBeCloseTo(1000);
  });

  it('návrhy 12-30 / A20: zábradlí po hraně desky jde jen s deskou a s ní ze skupiny i odejde', () => {
    const f = fixture();
    const [a, b] = [slab(f, 0), slab(f, 5000)];
    const railing = onEdge(f, a);
    const r = f.editor.execute('group.create', { memberIds: [railing, b] });
    expect(r.ok ? '' : r.error.message).toContain('s deskou');
    const [g = ''] = f.run('group.create', { memberIds: [a, b, railing] });
    f.run('group.copy', { groupId: g, vector: { x: 0, y: 9000 } });
    const hosts = Object.values(f.model.railings).map((r) => (r.segments[0] as { slabId: Id }).slabId);
    expect(new Set(hosts).size).toBe(2);
    const out = f.editor.execute('group.setMembers', { groupId: g, remove: [a] });
    expect(out.ok && out.notes?.join()).toContain('odešlo s prvkem');
    expect(leafMembers(f.model, g)).toEqual([b]);
    expect(f.model.railings[railing]).toBeDefined();
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('návrhy 12-30 / A20: v úpravách skupiny se zábradlí na cizí desce nepřidá, na desce skupiny ano', () => {
    const f = fixture();
    const [a, b] = [slab(f, 0), slab(f, 5000)];
    const [g = ''] = f.run('group.create', { memberIds: [a] });
    const base = f.model;
    const own = onEdge(f, a);
    onEdge(f, b);
    expect(drawnSince(base, f.model, g)).toEqual([own]);
  });

  it('návrhy 12-30 / A20: zábradlí na schodišti jde jen s ním, i když je schodiště ve vnořené skupině', () => {
    const { f, walls } = balcony();
    const stair = f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(9000, 0),
    })[0] as Id;
    const rail = f.run('railing.createOnStair', { stairId: stair, side: 'left' })[0] as Id;
    const [inner = ''] = f.run('group.create', { memberIds: [stair] });
    const [outer = ''] = f.run('group.create', { memberIds: [inner, ...walls, rail] });
    expect(f.model.groups[outer]?.memberIds).not.toContain(rail);
    // Kopie má schodiště i se zábradlím; změna schodiště se přenese a nic falešně nehlásí.
    f.run('group.copy', { groupId: outer, vector: vec(0, 9000) });
    expect(Object.keys(f.model.railings)).toHaveLength(3);
    const r = f.editor.execute('stair.update', { stairId: stair, width: 1000 });
    expect(r.ok && (r.notes ?? []).filter((n) => n.includes('Zábradlí'))).toEqual([]);
    expect(Object.keys(f.model.railings)).toHaveLength(3);
  });
});
