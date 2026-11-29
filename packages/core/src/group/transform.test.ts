// Fáze B skupin: přesun, kopie, pole, otočení a zrcadlení celé skupiny přes službu K1
// (pravidla-interakce: Skupiny prvků 4, 5).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import type { Id } from '../ids/index.ts';
import type { Wall } from '../wall/types.ts';
import { instancesOf, leafMembers } from './members.ts';
import { apply, compose, invert, mirrorAcross, relative, rotationAbout } from './placement.ts';

function setup() {
  const f = fixture();
  const a = f.line({ x: 0, y: 0 }, { x: 4000, y: 0 });
  const b = f.line({ x: 0, y: 0 }, { x: 0, y: 3000 });
  const [g] = f.run('group.create', { memberIds: [a, b], name: 'V1' }) as Id[];
  const walls = (gid: Id) => leafMembers(f.model, gid).map((id) => f.model.elements[id] as Wall);
  const lens = (gid: Id) =>
    walls(gid)
      .map((w) => Math.round(Math.hypot(w.path.end.x - w.path.start.x, w.path.end.y - w.path.start.y)))
      .sort((x, y) => x - y);
  return { f, a, b, g: g as Id, walls, lens };
}

const r = (p: { x: number; y: number }) => ({ x: Math.round(p.x), y: Math.round(p.y) });

describe('pravidla-interakce / skupiny 4: umístění instance (otočení, zrcadlení, posun)', () => {
  it('skupiny 4: skládání a inverze shodností vrátí bod', () => {
    const t = compose(rotationAbout({ x: 100, y: 50 }, 30), mirrorAcross({ x: 0, y: 0 }, { x: 1, y: 1 }));
    const p = { x: 1234, y: -567 };
    expect(r(apply(invert(t), apply(t, p)))).toEqual(r(p));
    expect(r(apply(mirrorAcross({ x: 0, y: 0 }, { x: 1, y: 1 }), { x: 10, y: 0 }))).toEqual({ x: 0, y: 10 });
    const a = { x: 10, y: 20, z: 0, rotationDeg: 90, mirrored: false };
    const b = { x: -500, y: 0, z: 0, rotationDeg: 0, mirrored: true };
    expect(r(apply(compose(relative(a, b), a), p))).toEqual(r(apply(b, p)));
  });
});

describe('pravidla-interakce / skupiny 4, 5: příkazy výběru nad celou skupinou', () => {
  it('skupiny 5: Kopie výběru (K) celé skupiny = propojená instance; groups independent = V1-2', () => {
    const { f, a, b, g } = setup();
    const [w] = f.run('selection.copy', { wallIds: [a, b], vector: { x: 6000, y: 0 } });
    const linked = instancesOf(f.model, f.model.groups[g]!.typeId);
    expect(linked).toHaveLength(2);
    expect(leafMembers(f.model, linked[1]!.id)).toContain(w);
    expect(linked[1]?.placement.x).toBe(8000);
    f.run('selection.copy', { wallIds: [a, b], vector: { x: 0, y: 6000 }, groups: 'independent' });
    expect(Object.values(f.model.groupTypes).map((t) => t.name)).toEqual(['V1', 'V1-2']);
  });

  it('skupiny 4: Pole (P) celé skupiny 6× – 7 propojených instancí, změna se přenese do všech', () => {
    const { f, a, b, g, lens } = setup();
    f.run('selection.copyArray', { wallIds: [a, b], vector: { x: 5000, y: 0 }, count: 6 });
    const all = instancesOf(f.model, f.model.groups[g]!.typeId);
    expect(all).toHaveLength(7);
    f.run('wall.moveEndpoint', { wallId: b, end: 'end', point: { x: 0, y: 4500 } });
    for (const x of instancesOf(f.model, f.model.groups[g]!.typeId)) expect(lens(x.id)).toEqual([4000, 4500]);
  });

  it('skupiny 4: Přesun (M) celé skupiny změní jen její umístění', () => {
    const { f, a, b, g } = setup();
    const [g2] = f.run('group.copy', { groupId: g, vector: { x: 6000, y: 0 } }) as Id[];
    const before = leafMembers(f.model, g2 as Id).map((id) => f.model.elements[id]);
    f.run('selection.move', { wallIds: [a, b], vector: { x: 0, y: -1000 } });
    expect(f.model.groups[g]?.placement).toMatchObject({ x: 2000, y: 500 });
    expect(leafMembers(f.model, g2 as Id).map((id) => f.model.elements[id])).toEqual(before);
  });

  it('skupiny 4: kopie skupiny nese i kótu mezi jejími stěnami', () => {
    const f = fixture();
    const a = f.line({ x: 0, y: 0 }, { x: 0, y: 3000 });
    const b = f.line({ x: 3000, y: 0 }, { x: 3000, y: 3000 });
    const [dim] = f.run('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: a, face: 'ref' },
        { wallId: b, face: 'ref' },
      ],
      viewId: f.viewId,
    });
    const [g] = f.run('group.create', { memberIds: [a, b, dim], name: 'Kótovaná' }) as Id[];
    const [g2] = f.run('group.copy', { groupId: g, vector: { x: 0, y: 5000 } }) as Id[];
    expect(f.model.groups[g2 as Id]?.memberIds.filter((id) => f.model.dimensions[id])).toHaveLength(1);
  });
});

describe('pravidla-interakce / skupiny 4: otočit a zrcadlit skupinu (group.transform)', () => {
  it('skupiny 4: otočená propojená kopie převezme změnu otočenou', () => {
    const { f, b, g, walls, lens } = setup();
    const [g2] = f.run('group.transform', {
      groupIds: [g],
      rotate: { center: { x: 10000, y: 0 }, angleDeg: 90 },
      copy: true,
    }) as Id[];
    expect(f.model.groups[g2 as Id]?.placement.rotationDeg).toBe(90);
    f.run('wall.moveEndpoint', { wallId: b, end: 'end', point: { x: 0, y: 5000 } });
    expect(lens(g2 as Id)).toEqual([4000, 5000]);
    // Stěna b (svislá) je v otočené kopii vodorovná.
    const horiz = walls(g2 as Id).filter((w) => Math.abs(w.path.end.y - w.path.start.y) < 1);
    expect(horiz.map((w) => Math.round(Math.abs(w.path.end.x - w.path.start.x)))).toEqual([5000]);
  });

  it('skupiny 4: zrcadlená samostatná kopie, otočení na místě nezmění ostatní instance', () => {
    const { f, g } = setup();
    const [m2] = f.run('group.transform', {
      groupIds: [g],
      mirror: { a: { x: 5000, y: 0 }, b: { x: 5000, y: 1000 } },
      copy: true,
      linked: false,
    }) as Id[];
    expect(f.model.groups[m2 as Id]?.placement).toMatchObject({ x: 8000, mirrored: true });
    expect(f.model.groupTypes[f.model.groups[m2 as Id]!.typeId]?.name).toBe('V1-2');
    const [c] = f.run('group.copy', { groupId: g, vector: { x: 0, y: 8000 } }) as Id[];
    const keep = leafMembers(f.model, c as Id);
    f.run('group.transform', { groupIds: [g], rotate: { center: { x: 0, y: 0 }, angleDeg: 180 } });
    expect(f.model.groups[g]?.placement.rotationDeg).toBe(180);
    expect(leafMembers(f.model, c as Id)).toEqual(keep);
  });

  it('skupiny 4 / rozbor 13: skupinu s trámem jde otočit (K1 otáčí všechny druhy)', () => {
    const f = fixture();
    const [beam] = f.run('beam.create', {
      storeyId: f.storeyId,
      role: 'beam',
      start: { x: 0, y: 0, z: 2500 },
      end: { x: 3000, y: 0, z: 2500 },
    });
    const [g] = f.run('group.create', { memberIds: [beam] });
    const res = f.editor.execute('group.transform', {
      groupIds: [g],
      rotate: { center: { x: 0, y: 0 }, angleDeg: 90 },
      copy: true,
    });
    expect(res.ok).toBe(true);
  });
});
