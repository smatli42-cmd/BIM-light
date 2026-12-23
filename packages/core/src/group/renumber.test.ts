// Revize 2026-12-24 (RD-50): skupina ve více podlažích a nové podlaží mezi nimi.
import { describe, expect, it } from 'vitest';
import type { Wall } from '../wall/types.ts';
import type { Id } from '../ids/index.ts';
import { heightError, resolveHeight } from '../model/height.ts';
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
});
