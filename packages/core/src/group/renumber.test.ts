// Revize 2026-12-24 (RD-50): skupina ve více podlažích a nové podlaží mezi nimi.
import { describe, expect, it } from 'vitest';
import type { Wall } from '../wall/types.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { heightError, resolveHeight } from '../model/height.ts';
import { vec } from '../geometry/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { leafMembers } from './members.ts';

/** Skupina stěn v 1.NP a propojená kopie v horním podlaží (6000 mm). */
function twoStoreys() {
  const f = fixture();
  const [up = ''] = f.run('storey.create', { name: 'Horní', elevation: 6000, height: 3000 });
  const walls = room(f);
  const top = { kind: 'storey', storeys: 1, offset: 0 };
  f.run('wall.setHeight', { wallIds: walls, height: { baseOffset: 0, top } });
  const [g = ''] = f.run('group.create', { memberIds: walls });
  const [g2 = ''] = f.run('group.copyToStoreys', { groupId: g, storeyIds: [up] });
  const wallsOf = (id: Id) => leafMembers(f.model, id).map((x) => f.model.elements[x] as Wall);
  const height = (w: Wall) => resolveHeight(f.model, w.height);
  return { f, g, g2, wallsOf, height };
}

describe('revize 2026-12-24 RD-50: nové podlaží mezi instancemi skupiny', () => {
  it('RD-50: stěny obou instancí zůstanou tytéž a mají stejné výšky jako dřív', () => {
    const { f, g, g2, wallsOf, height } = twoStoreys();
    const [low, high] = [wallsOf(g), wallsOf(g2)];
    const were = [...low, ...high].map(height);
    f.run('storey.create', { name: 'Mezipatro', elevation: 3000, height: 3000 });
    const now = [...wallsOf(g), ...wallsOf(g2)];
    expect(now.map((w) => w.id)).toEqual([...low, ...high].map((w) => w.id));
    expect(now.map((w) => heightError(f.model, w.height))).toEqual(now.map(() => null));
    expect(now.map(height)).toEqual(were);
  });

  it('RD-50: změna stěny dole se přenese nahoru, i když „podlaží + 2“ nad horní instancí není', () => {
    const { f, g, g2, wallsOf, height } = twoStoreys();
    f.run('storey.create', { name: 'Mezipatro', elevation: 3000, height: 3000 });
    f.run('wall.setType', { wallIds: [wallsOf(g)[0]?.id], typeId: f.type('Příčka 125') });
    const high = wallsOf(g2);
    expect(high[0]?.typeId).toBe(f.type('Příčka 125'));
    expect(high.map((w) => heightError(f.model, w.height))).toEqual(high.map(() => null));
    expect(high.map(height).map((h) => h.bottom)).toEqual(high.map(() => 6000));
  });

  it('RD-58: úprava horní kopie nezmění vazbu výšky dolních stěn („podlaží + 2“ zůstane)', () => {
    const { f, g, g2, wallsOf } = twoStoreys();
    f.run('storey.create', { name: 'Mezipatro', elevation: 3000, height: 3000 });
    const typeId = f.type('Příčka 125');
    f.run('wall.setType', { wallIds: [wallsOf(g)[0]?.id], typeId });
    const tops = wallsOf(g).map((w) => w.height);
    f.run('wall.setType', { wallIds: [wallsOf(g2)[1]?.id], typeId });
    expect(wallsOf(g)[1]?.typeId).toBe(typeId);
    expect(wallsOf(g).map((w) => w.height)).toEqual(tops);
  });

  it('RD-58: stěna připojená k desce mimo skupinu zůstane připojená i po úpravě kopie v jiném podlaží', () => {
    const { f, g, g2, wallsOf } = twoStoreys();
    const outline = [vec(-500, -500), vec(9000, -500), vec(9000, 9000), vec(-500, 9000)];
    const [slabId = ''] = f.run('slab.create', {
      storeyId: wallsOf(g2)[0]?.storeyId,
      typeId: Object.keys(f.model.slabTypes)[0],
      outline,
    });
    f.run('wall.setHeight', {
      wallIds: wallsOf(g).map((w) => w.id),
      height: { baseOffset: 0, top: { kind: 'slab', slabId, offset: 0 } },
    });
    const tops = wallsOf(g).map((w) => w.height);
    expect(tops[0]?.top).toMatchObject({ kind: 'slab', slabId });
    f.run('wall.setType', { wallIds: [wallsOf(g2)[1]?.id], typeId: f.type('Příčka 125') });
    expect(wallsOf(g)[1]?.typeId).toBe(f.type('Příčka 125'));
    expect(wallsOf(g).map((w) => w.height)).toEqual(tops);
  });

  it('RD-58: změna výšky v horní kopii se do dolní instance přenese jako dřív', () => {
    const { f, g, g2, wallsOf } = twoStoreys();
    const top = { kind: 'height', value: 2200 };
    f.run('wall.setHeight', { wallIds: [wallsOf(g2)[1]?.id], height: { baseOffset: 0, top } });
    expect(wallsOf(g).map((w) => w.height.top.kind)).toEqual(['storey', 'height', 'storey', 'storey']);
  });

  it('RD-58: rozdělená stěna horní kopie má dole vazbu výšky na obou polovinách', () => {
    const { f, g, g2, wallsOf } = twoStoreys();
    f.run('storey.create', { name: 'Mezipatro', elevation: 3000, height: 3000 });
    f.run('wall.setType', { wallIds: [wallsOf(g)[0]?.id], typeId: f.type('Příčka 125') });
    const w = wallsOf(g2)[0] as Wall;
    const mid = (k: 'x' | 'y') => (w.path.start[k] + w.path.end[k]) / 2;
    f.run('wall.split', { wallId: w.id, point: { x: mid('x'), y: mid('y') } });
    const top = { kind: 'storey', storeys: 2, offset: 0 };
    expect(wallsOf(g).map((x) => x.height.top)).toEqual(wallsOf(g2).map(() => top));
    expect(wallsOf(g)).toHaveLength(5);
  });
});

describe('revize 2026-12-24 RD-63: záměna typu skupiny nemění ostatní instance', () => {
  it('RD-63: jiná instance cílového typu si nechá prvky, vazbu výšky i zásuvku na stěně', () => {
    const { f, g, g2, wallsOf } = twoStoreys();
    f.run('storey.create', { name: 'Mezipatro', elevation: 3000, height: 3000 });
    const low = wallsOf(g);
    f.run('electro.create', { typeId: 'et-socket', wallId: low[0]?.id, offset: 1000 });
    f.run('group.detach', { groupId: g2 });
    f.run('wall.delete', { wallIds: [wallsOf(g2)[1]?.id] });
    f.run('group.setType', { groupId: g2, typeId: f.model.groups[g]?.typeId });
    expect(wallsOf(g2)).toHaveLength(4);
    expect(wallsOf(g)).toEqual(low);
    expect(Object.values(f.model.electroElements)).toHaveLength(1);
  });
});

it('revize 2026-12-24 RD-66: kóty na skříň kopie, kterou přenos nahradil, nezůstanou viset', () => {
  const f = fixture();
  const at = (x: number) => ({
    storeyId: f.storeyId,
    point: { x, y: 0 },
    width: 600,
    height: 720,
    depth: 560,
  });
  const [free = ''] = f.run('cabinet.create', at(6000));
  const [cab = ''] = f.run('cabinet.create', at(0));
  const [g] = f.run('group.create', { memberIds: [cab, ...room(f)] });
  const [g2 = ''] = f.run('group.copy', { groupId: g, vector: { x: 2000, y: 0 } });
  const copy = leafMembers(f.model, g2).find((id) => f.model.cabinets[id]) ?? '';
  const board = (id: Id) => f.model.cabinets[id]?.boards[0]?.id;
  const ref = (ownerId: Id) => ({ outline: 'cabinet', ownerId, boardId: board(ownerId), edge: 1 });
  f.run('dimension.create', {
    viewId: Object.keys(f.model.views)[0],
    kind: 'linear',
    refs: [ref(copy), ref(free)],
  });
  const [sectionId] = f.run('section.create', { start: { x: -500, y: 280 }, end: { x: 9000, y: 280 } });
  const edge = { kind: 'board', cabinetId: copy, boardId: board(copy), edge: 'top' };
  f.run('levelDim.create', { sectionId, ref: edge, at: 300 });
  f.run('cabinet.setCorpus', { cabinetId: cab, height: 800 });
  expect(f.model.cabinets[copy]).toBeUndefined();
  expect(checkIntegrity(f.model).filter((i) => i.severity === 'error')).toEqual([]);
  expect([f.model.dimensions, f.model.levelDims]).toEqual([{}, {}]);
});
