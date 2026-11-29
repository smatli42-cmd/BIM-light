// Přenos změn do propojených instancí i u prvků v hostiteli (skupiny-rozbor chyby 1, 2): otvor ve stěně
// skupiny (změna rozměru, nový otvor), místnost a kóta jako členové; posun celé instance = jen umístění.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import type { Id } from '../ids/index.ts';
import { leafMembers } from './members.ts';

function setup() {
  const f = fixture();
  const w = f.line({ x: 0, y: 0 }, { x: 5000, y: 0 });
  const [op] = f.run('opening.create', { wallId: w, offset: 1000, width: 1200 });
  const [g] = f.run('group.create', { memberIds: [w], name: 'O1' });
  const [g2] = f.run('group.copy', { groupId: g, vector: { x: 0, y: 8000 } });
  const copyWall = () => leafMembers(f.model, g2 as Id).find((id) => f.model.elements[id]) as Id;
  const openingsOf = (wallId: Id) => Object.values(f.model.openings).filter((o) => o.hostId === wallId);
  return { f, w, op: op as Id, g: g as Id, g2: g2 as Id, copyWall, openingsOf };
}

describe('skupiny-rozbor chyby 1, 2: otvory ve stěnách propojené skupiny', () => {
  it('chyba 1: změna šířky otvoru v jedné instanci se přenese do druhé', () => {
    const { f, op, copyWall, openingsOf } = setup();
    f.run('opening.update', { openingIds: [op], width: 1500 });
    expect(openingsOf(copyWall()).map((o) => o.width)).toEqual([1500]);
  });

  it('chyba 1: posun otvoru po stěně se přenese, jedno Undo vrátí obě instance', () => {
    const { f, op, copyWall, openingsOf } = setup();
    f.run('opening.move', { openingIds: [op], distance: 500 });
    expect(openingsOf(copyWall()).map((o) => o.offset)).toEqual([1500]);
    f.editor.undo();
    expect(openingsOf(copyWall()).map((o) => o.offset)).toEqual([1000]);
  });

  it('chyba 2: nový otvor ve stěně skupiny přibude i v propojené instanci', () => {
    const { f, w, copyWall, openingsOf } = setup();
    f.run('opening.create', { wallId: w, offset: 3000, width: 900 });
    expect(
      openingsOf(copyWall())
        .map((o) => o.width)
        .sort(),
    ).toEqual([1200, 900].sort());
  });

  it('chyby 1, 2: posun celé instance s místností a otvorem dál mění jen umístění', () => {
    const f = fixture();
    const walls = [
      f.line({ x: 0, y: 0 }, { x: 4000, y: 0 }),
      f.line({ x: 4000, y: 0 }, { x: 4000, y: 3000 }),
      f.line({ x: 4000, y: 3000 }, { x: 0, y: 3000 }),
      f.line({ x: 0, y: 3000 }, { x: 0, y: 0 }),
    ];
    f.run('opening.create', { wallId: walls[0], offset: 1000, width: 900 });
    const [room] = f.run('room.create', { storeyId: f.storeyId, point: { x: 2000, y: 1500 }, name: 'Pokoj' });
    const [g] = f.run('group.create', { memberIds: [...walls, room] });
    const [g2] = f.run('group.copy', { groupId: g, vector: { x: 10000, y: 0 } });
    const keep = leafMembers(f.model, g2 as Id);
    f.run('selection.move', { wallIds: walls, roomIds: [room], vector: { x: 0, y: 500 } });
    expect(f.model.groups[g as Id]?.placement.y).toBe(2000);
    expect(leafMembers(f.model, g2 as Id)).toEqual(keep);
  });
});

describe('skupiny-rozbor chyba 3: kóta vedoucí ven ze skupiny', () => {
  const twoWalls = () => {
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
    return { f, a, b, dim: dim as Id };
  };

  it('chyba 3: kóta na stěnu mimo skupinu se do skupiny nevezme – kopie má stejné členy jako originál', () => {
    const { f, a, dim } = twoWalls();
    const [g] = f.run('group.create', { memberIds: [a, dim] });
    expect(f.model.groups[g as Id]?.memberIds).toEqual([a]);
    const [g2] = f.run('group.copy', { groupId: g, vector: { x: 0, y: 5000 } });
    expect(f.model.groups[g2 as Id]?.memberIds).toHaveLength(1);
  });

  it('chyba 3: odebrání kótované stěny ze skupiny vyřadí i kótu (jinak by vedla ven)', () => {
    const { f, a, b, dim } = twoWalls();
    const [g] = f.run('group.create', { memberIds: [a, b, dim] });
    expect(f.model.groups[g as Id]?.memberIds).toContain(dim);
    f.run('group.setMembers', { groupId: g, remove: [b] });
    expect(f.model.groups[g as Id]?.memberIds).toEqual([a]);
  });
});
