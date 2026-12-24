// Dvě propojené instance skupiny změněné jedním příkazem (fronta 08-4): provedou se obě změny, odporující si
// změny příkaz odmítne; stejná změna ve všech instancích se udělá jednou.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { Wall } from '../wall/types.ts';
import { followAll } from '../commands/follow.ts';
import { leafMembers } from './members.ts';

/** Tři propojené instance vazby U: stěna 0 vodorovná 4 m, stěny 1 a 2 svislé 3 m; po 10 m vedle sebe. */
function setup(count = 2) {
  const f = fixture();
  const ids = [
    f.line({ x: 0, y: 0 }, { x: 4000, y: 0 }),
    f.line({ x: 0, y: 0 }, { x: 0, y: 3000 }),
    f.line({ x: 4000, y: 0 }, { x: 4000, y: 3000 }),
  ];
  const [g] = f.run('group.create', { memberIds: ids, name: 'Vazba' });
  const more = f.run('group.copy', { groupId: g, vector: { x: 10000, y: 0 }, count });
  const groups = [g, ...more] as Id[];
  const walls = (i: number) =>
    leafMembers(f.model, groups[i] as Id).map((id) => f.model.elements[id] as Wall);
  const at = (i: number, k: number) => walls(i)[k]?.id as Id;
  /** Délky stěn instance bez pořadí. */
  const lengths = (i: number) =>
    walls(i)
      .map((w) => Math.round(Math.hypot(w.path.end.x - w.path.start.x, w.path.end.y - w.path.start.y)))
      .sort((a, b) => a - b);
  return { f, groups, walls, at, lengths };
}

describe('fronta 08-4: dvě propojené instance změněné naráz', () => {
  it('fronta 08-4: smazání různých členů ve dvou instancích smaže oba všude', () => {
    const { f, at, walls } = setup();
    f.run('selection.delete', { wallIds: [at(0, 1), at(1, 2)] });
    for (const i of [0, 1, 2]) {
      expect(walls(i)).toHaveLength(1);
      expect(walls(i)[0]?.path.end.y).toBe(0);
    }
  });

  it('fronta 08-4: smazání ve dvou a změna ve třetí instanci se provedou všechny', () => {
    const { f, at, walls } = setup();
    f.run('selection.delete', { wallIds: [at(2, 1), at(1, 2)] });
    expect([0, 1, 2].map((i) => walls(i).length)).toEqual([1, 1, 1]);
  });

  it('fronta 08-4: stejná změna ve všech instancích projde beze změny id první', () => {
    const { f, at, walls } = setup();
    const first = at(0, 1);
    f.run('wall.setProperties', { wallIds: [first, at(1, 1), at(2, 1)], status: 'demolished' });
    expect(at(0, 1)).toBe(first);
    for (const i of [0, 1, 2])
      expect(walls(i).map((w) => w.status === 'demolished')).toEqual([false, true, false]);
  });

  it('fronta 08-4: různé stěny ve třech instancích změněné naráz se změní všude', () => {
    const { f, at, walls } = setup();
    f.run('wall.setProperties', { wallIds: [at(0, 0), at(1, 1), at(2, 2)], status: 'demolished' });
    for (const i of [0, 1, 2]) expect(walls(i).every((w) => w.status === 'demolished')).toBe(true);
  });

  it('fronta 08-4: posun levé stěny v jedné a pravé ve druhé instanci se provede v obou', () => {
    const { f, at, lengths } = setup(1);
    f.run('wall.move', { wallIds: [at(0, 1), at(1, 2)], vector: { x: -500, y: 0 } });
    // Vodorovná stěna je napojená jen na pravou: zkrátí se o 500, levá stěna stojí o 500 dál vlevo.
    expect(lengths(0)).toEqual([3000, 3000, 3500]);
    expect(lengths(1)).toEqual([3000, 3000, 3500]);
    const x0 = f.model.elements[at(0, 1)] as Wall;
    const x1 = f.model.elements[at(1, 1)] as Wall;
    expect([x0.path.start.x, x1.path.start.x]).toEqual([-500, 9500]);
  });

  it('fronta 08-4: tentýž prvek změněný ve dvou instancích různě příkaz odmítne a model nechá', () => {
    const { f, groups, at } = setup(1);
    f.run('group.transform', {
      groupIds: [groups[1]],
      rotate: { center: { x: 12000, y: 0 }, angleDeg: 90 },
    });
    const before = f.model;
    // Stejný posun v pootočené instanci znamená pro skupinu jiný směr.
    const r = f.editor.execute('wall.move', {
      wallIds: [at(0, 1), at(1, 1)],
      vector: { x: -500, y: 0 },
    });
    expect(r).toMatchObject({ ok: false, error: { message: /Skupina „Vazba“.*Uprav je postupně/ } });
    expect(f.model).toBe(before);
  });

  it('fronta 08-4: smazání stěny v jedné a jejího okna v druhé instanci projde, výsledek je stejný', () => {
    const { f, at } = setup(1);
    const window = (wall: Id) =>
      f.run('opening.create', { wallId: wall, offset: 1000, width: 900, height: 1200 });
    window(at(0, 1));
    const holes = () => Object.values(f.model.openings);
    expect(holes()).toHaveLength(2);
    const other = holes().find((o) => o.hostId === at(1, 1));
    f.run('selection.delete', { wallIds: [at(0, 1)], openingIds: [other?.id] });
    expect(holes()).toHaveLength(0);
  });

  it('fronta 08-4: nová okna v různých stěnách dvou instancí jsou pak v obou obě', () => {
    const { f, at, walls } = setup(1);
    const probe = (wall: Id) => {
      const before = f.model;
      f.run('opening.create', { wallId: wall, offset: 1000, width: 900, height: 1200 });
      const o = Object.values(f.model.openings).find((x) => x.hostId === wall && !before.openings[x.id]);
      f.editor.undo();
      return o as NonNullable<typeof o>;
    };
    const [a, b, twin] = [probe(at(0, 1)), probe(at(1, 2)), probe(at(1, 1))];
    let n = 0;
    const ctx = { newId: () => `nove-${++n}`, variant: { kind: 'main' } as const };
    const add = (...list: (typeof a)[]) => ({
      ...f.model,
      openings: { ...f.model.openings, ...Object.fromEntries(list.map((o) => [o.id, o])) },
    });
    const both = followAll(f.model, add(a, b), ctx);
    const count = (m: typeof both, i: number) =>
      leafMembers(m, Object.keys(m.groups)[i] ?? '').map(
        (w) => Object.values(m.openings).filter((o) => o.hostId === w).length,
      );
    expect(walls(0)).toHaveLength(3);
    expect([count(both, 0), count(both, 1)]).toEqual([
      [0, 1, 1],
      [0, 1, 1],
    ]);
    // Stejné okno přidané do obou instancí naráz se nezdvojí.
    const same = followAll(f.model, add(a, twin), ctx);
    expect([count(same, 0), count(same, 1)]).toEqual([
      [0, 1, 0],
      [0, 1, 0],
    ]);
  });

  it('fronta 08-4: jeden krok Zpět vrátí obě změny', () => {
    const { f, at } = setup();
    const before = f.model;
    f.run('selection.delete', { wallIds: [at(0, 1), at(1, 2)] });
    f.editor.undo();
    expect(f.model).toBe(before);
  });
});
