// Rozešlé rohy v kontrole modelu (docs/akceptace-po-kontrolach-2026-12-30.md, A13). Že všechny ukázky jsou bez nového
// nálezu, hlídá samples/samples.test.ts proti seznamu testing/known-findings.ts.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { modelCheck } from '../queries/check.ts';
import { fixture, room } from '../testing/fixture.ts';
import type { Wall } from '../wall/types.ts';

const T = 'návrhy 12-30 / A13';
type F = ReturnType<typeof fixture>;

const found = (m: Model) => modelCheck.run(m, {}).filter((i) => i.kind === 'detached');

/** Stěna posunutá bez sousedů – tak ji mohlo uložit vydání 2. */
function torn(m: Model, id: Id, by: Vec2, more: Partial<Wall> = {}): Model {
  const w = m.elements[id] as Wall;
  const move = (p: Vec2) => vec(p.x + by.x, p.y + by.y);
  const path = { ...w.path, start: move(w.path.start), end: move(w.path.end) };
  return { ...m, elements: { ...m.elements, [id]: { ...w, ...more, path } as Wall } };
}
/** Pravá stěna místnosti 4 × 3 m odtržená o `by` od horní a spodní. */
function tornRoom(by: number, more: Partial<Wall> = {}) {
  const f = fixture();
  const ids = room(f);
  return { f, ids, m: torn(f.model, ids[2], vec(by, 0), more) };
}
/** Příčka od spodní k horní stěně, končí na jejich lících. */
const partition = (f: F) =>
  f.line(vec(2000, 0), vec(2000, 3000), { typeId: f.type('Příčka 100'), autoConnect: true });

describe(T, () => {
  it(`${T}: konce 500 mm od sebe – nález s mezerou a oběma stěnami`, () => {
    const { ids, m } = tornRoom(500);
    const list = found(m);
    expect(list.map((i) => i.message)).toEqual(
      Array(2).fill('Stěny jsou napojené, ale nedotýkají se (500 mm)'),
    );
    const pairs = list.map((i) => [...i.wallIds].sort());
    expect(pairs).toContainEqual([ids[1], ids[2]].sort());
    expect(pairs).toContainEqual([ids[2], ids[3]].sort());
    const elsewhere = Object.values(modelCheck.run(m, { storeyId: 'jiné' }));
    expect(elsewhere).toEqual([]);
  });

  it(`${T}: mezera do 1 mm se nehlásí, 2 mm ano`, () => {
    expect(found(tornRoom(0).m)).toEqual([]);
    expect(found(tornRoom(0.9).m)).toEqual([]);
    expect(found(tornRoom(2).m)).toHaveLength(2);
  });

  it(`${T}: tupé napojení na líc a křížení se nehlásí; příčka odtržená od líce ano`, () => {
    const f = fixture();
    room(f);
    const p = partition(f);
    f.line(vec(1000, 1500), vec(3000, 1500), { typeId: f.type('Příčka 100'), autoCross: true });
    const ends = Object.values(f.model.relations).filter(
      (c) => c.kind === 'wall-connection' && [c.relating.at, c.related.at].includes('ATPATH'),
    );
    expect(ends.length).toBeGreaterThan(2);
    expect(found(f.model)).toEqual([]);
    const list = found(torn(f.model, p, vec(0, -200)));
    expect(list.map((i) => i.message)).toEqual(['Stěny jsou napojené, ale nedotýkají se (200 mm)']);
  });

  it(`${T}: bouraná stěna, zakázané napojení a stěna vikýře mlčí`, () => {
    expect(found(tornRoom(500, { status: 'demolished' }).m)).toEqual([]);
    const { m } = tornRoom(500);
    const relations = Object.fromEntries(
      Object.entries(m.relations).map(([id, c]) => [
        id,
        c.kind === 'wall-connection' ? { ...c, noJoin: true } : c,
      ]),
    );
    expect(found({ ...m, relations })).toEqual([]);
    const generator = { generatorId: 'vikyr', key: 'front', locked: false } as unknown as NonNullable<
      Wall['generator']
    >;
    expect(found(tornRoom(500, { generator }).m)).toEqual([]);
  });

  it(`${T}: dilatace – dvě stěny vedle sebe mlčí`, () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(4000, 0));
    const b = f.line(vec(4000, 0), vec(8000, 0), { autoConnect: true });
    expect(found(torn(f.model, b, vec(-4000, 350)))).toEqual([]);
    expect(found(torn(f.model, a, vec(-60, 0)))).toHaveLength(1);
  });

  it(`${T}: kontrola nic neopraví; posun o 10 mm a zpět roh spojí a nález zmizí`, () => {
    const { f, ids, m } = tornRoom(500);
    const before = JSON.stringify(m);
    expect(found(m)).toHaveLength(2);
    expect(JSON.stringify(m)).toBe(before);
    f.editor.load(m);
    f.run('wall.move', { wallIds: [ids[2]], vector: vec(10, 0) });
    f.run('wall.move', { wallIds: [ids[2]], vector: vec(-10, 0) });
    expect(found(f.model)).toEqual([]);
    expect(f.wall(ids[2]).path.start.x).toBeCloseTo(4500, 6);
  });
});
