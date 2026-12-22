// Deska sleduje stěny, etapa DS2 (jádro pro rozhraní; návrh deska-sleduje-stěny 3.3): celý obvod stěn, volba
// čáry stěny a odsazení, změna reference hrany, obnovení jedné hrany a nálezy DS1b-1 a DS1b-2.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { putElements } from '../model/update.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { slabArea } from './geometry.ts';
import { followSlabs } from './link.ts';
import { slabEdgeIndexAt } from './pick.ts';
import { getSlab } from './queries.ts';

const typeOf = (f: Fixture, name: string) =>
  Object.values(f.model.slabTypes).find((t) => t.name === name)!.id;
const create = (f: Fixture, params: Record<string, unknown>) =>
  f.run('slab.create', { storeyId: f.storeyId, typeId: typeOf(f, 'Podlaha anhydrit 150'), ...params })[0]!;
const around = (f: Fixture, walls: Record<string, unknown>) => create(f, { walls });
const RECT = [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)];
const edges = (f: Fixture, id: string) => getSlab(f.model, id).edges ?? [];
const linked = (f: Fixture, id: string) => edges(f, id).filter((e) => e.link).length;
const m2 = (f: Fixture, id: string) => Math.round(slabArea(getSlab(f.model, id)) / 1e4) / 100;
const box = (f: Fixture, id: string) => {
  const o = getSlab(f.model, id).outline;
  const [xs, ys] = [o.map((p) => p.x), o.map((p) => p.y)];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((v) => Math.round(v));
};

describe('navrh-deska-sleduje-steny / 3.3 bod 2: celý obvod jednou stěnou', () => {
  it('navrh-deska-sleduje-steny / 3.3 bod 2: walls.loopOf – deska po vnitřních lících, hrany navázané', () => {
    const f = fixture();
    const [, , right] = room(f);
    const id = around(f, { loopOf: right });
    expect(box(f, id)).toEqual([0, 0, 4000, 3000]);
    expect(linked(f, id)).toBe(4);
    f.run('wall.move', { wallIds: [right], vector: vec(1000, 0) });
    expect(m2(f, id)).toBe(15);
  });

  it('navrh-deska-sleduje-steny / 3.3 bod 2: stěna mezi dvěma prostory – rozhodne strana kliku', () => {
    const f = fixture();
    room(f, 8000, 3000);
    const mid = f.line(vec(4000, 0), vec(4000, 3000), { referenceLine: 'axis' });
    const left = around(f, { loopOf: mid, point: vec(3900, 1500) });
    const rightSide = around(f, { loopOf: mid, point: vec(4100, 1500) });
    expect(box(f, left)[2]).toBeLessThan(4000);
    expect(box(f, rightSide)[0]).toBeGreaterThan(4000);
    expect(linked(f, left)).toBe(4);
  });

  it('navrh-deska-sleduje-steny / 3.3 bod 2: stěny, které prostor neuzavírají, desku nevytvoří', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(4000, 0));
    const r = f.editor.execute('slab.create', {
      storeyId: f.storeyId,
      typeId: typeOf(f, 'Podlaha anhydrit 150'),
      walls: { loopOf: w },
    });
    expect(r.ok).toBe(false);
  });

  it('navrh-deska-sleduje-steny / 3.3 bod 2: reference a odsazení platí pro všechny hrany obvodu', () => {
    const f = fixture();
    const [bottom] = room(f);
    const axis = around(f, { loopOf: bottom, reference: 'axis' });
    expect(box(f, axis)).toEqual([-150, -150, 4150, 3150]);
    expect(edges(f, axis).every((e) => e.link?.reference === 'axis')).toBe(true);
    const inset = around(f, { loopOf: bottom, offset: 20 });
    expect(box(f, inset)).toEqual([20, 20, 3980, 2980]);
  });

  it('kontrola DS2: deska hluboko pod stěnami (−500) – Shift+klik drží zvolenou čáru a hrany naváže', () => {
    const f = fixture();
    const [bottom] = room(f);
    const id = create(f, { walls: { loopOf: bottom, reference: 'axis' }, topOffset: -500 });
    expect(box(f, id)).toEqual([-150, -150, 4150, 3150]);
    expect(linked(f, id)).toBe(4);
  });

  it('navrh-deska-sleduje-steny / 3.1: vybrané stěny s referencí vnější líc a odsazením', () => {
    const f = fixture();
    const walls = room(f);
    const id = around(f, { wallIds: walls, reference: 'outerFace', offset: 50 });
    expect(box(f, id)).toEqual([-250, -250, 4250, 3250]);
  });
});

describe('navrh-deska-sleduje-steny / 3.3 bod 3: hrana z místní nabídky', () => {
  it('navrh-deska-sleduje-steny / 3.3 bod 3: změna reference a odsazení stejné stěny', () => {
    const f = fixture();
    const [, , right] = room(f);
    const id = create(f, { outline: RECT });
    f.run('slab.setEdgeLink', { slabId: id, edge: 1, wallId: right, reference: 'axis' });
    expect(box(f, id)[2]).toBe(4150);
    f.run('slab.setEdgeLink', { slabId: id, edge: 1, wallId: right, offset: 40 });
    expect(edges(f, id)[1]?.link).toMatchObject({ reference: 'axis', offset: 40 });
    expect(box(f, id)[2]).toBe(4110);
    f.run('slab.setEdgeLink', { slabId: id, edge: 1, wallId: right, reference: 'face' });
    expect(edges(f, id)[1]?.link).toMatchObject({ reference: 'face', offset: 0 });
  });

  it('navrh-deska-sleduje-steny / 3.3 bod 3: změna reference hrany přes dvě stěny si obě nechá', () => {
    const f = fixture();
    const [, top] = room(f);
    const id = create(f, { outline: RECT });
    f.run('wall.split', { wallId: top, point: vec(1500, 3000) });
    expect(edges(f, id)[2]?.link?.wallIds).toHaveLength(2);
    f.run('slab.setEdgeLink', { slabId: id, edge: 2, wallId: top, reference: 'axis' });
    expect(edges(f, id)[2]?.link?.wallIds).toHaveLength(2);
    expect(box(f, id)[3]).toBe(3150);
  });

  it('navrh-deska-sleduje-steny / 3.3 bod 3: obnovení jedné hrany nemění ručně navázanou jinou hranu', () => {
    const f = fixture();
    const [, , right] = room(f);
    const id = create(f, { outline: RECT });
    // Ručně navázaná hrana mimo dotyk (odsazení 500 mm do desky) a odpojená dolní hrana.
    f.run('slab.setEdgeLink', { slabId: id, edge: 1, wallId: right, offset: 500 });
    f.run('slab.setEdgeLink', { slabId: id, edge: 0, wallId: null });
    f.run('slab.restoreLink', { slabId: id, edge: 0 });
    expect(edges(f, id)[1]?.link).toMatchObject({ offset: 500 });
    expect(linked(f, id)).toBe(4);
    f.run('slab.setEdgeLink', { slabId: id, edge: 0, wallId: null });
    f.run('slab.restoreLink', { slabId: id });
    expect(edges(f, id)[1]?.link).toMatchObject({ offset: 500 });
    expect(linked(f, id)).toBe(4);
  });

  it('navrh-deska-sleduje-steny / 3.3 bod 3: slabEdgeIndexAt – hrana pod kurzorem', () => {
    const f = fixture();
    room(f);
    const id = create(f, { outline: RECT });
    const s = getSlab(f.model, id);
    expect(slabEdgeIndexAt(s, vec(3995, 1500), 20)).toBe(1);
    expect(slabEdgeIndexAt(s, vec(2000, 1500), 20)).toBeNull();
  });
});

/** Prostor s obloukovou horní stěnou (půlkruh nad úsečkou). */
function arcRoom(f: Fixture) {
  const base = f.line(vec(0, 0), vec(4000, 0));
  const arc = f.run('wall.create', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    path: { kind: 'arc', start: vec(4000, 0), end: vec(0, 0), bulge: 1 },
  })[0]!;
  return { base, arc };
}

describe('navrh-deska-sleduje-steny / 3.2 bod 4 a 8: nálezy DS1b', () => {
  it('kontrola DS1b-1: volná hrana podél změněné a nezměněné stěny za sebou nese obě', () => {
    const f = fixture();
    const a = f.line(vec(4000, 0), vec(4000, 1500));
    const b = f.line(vec(4000, 1500), vec(4000, 3000));
    const id = create(f, { outline: RECT });
    // Stav „volná hrana, stěna A už stojí, B právě přibyla“.
    const free = { ...getSlab(f.model, id), edges: RECT.map(() => ({})) };
    const after = putElements(f.model, [free]);
    const { [b]: _new, ...rest } = after.elements;
    const m = followSlabs({ ...after, elements: rest }, after);
    expect(getSlab(m, id).edges?.[1]?.link?.wallIds).toEqual([b, a]);
  });

  it('kontrola DS1b-2: oblouková hrana přes dvě části se po jejich rozjetí rozdělí', () => {
    const f = fixture();
    const { arc } = arcRoom(f);
    const id = around(f, { loopOf: arc });
    expect(linked(f, id)).toBe(2);
    const [b] = f.run('wall.split', { wallId: arc, point: vec(2000, 2000) });
    const withBoth = edges(f, id).find((e) => e.link?.wallIds.length === 2);
    expect(withBoth).toBeDefined();
    const before = m2(f, id);
    const r = f.wall(b!).path;
    f.run('wall.curve', {
      wallId: b,
      through: vec((r.start.x + r.end.x) / 2 - 900, (r.start.y + r.end.y) / 2 + 900),
    });
    expect(edges(f, id).some((e) => (e.link?.wallIds.length ?? 0) > 1)).toBe(false);
    expect(linked(f, id)).toBeGreaterThanOrEqual(3);
    expect(m2(f, id)).not.toBe(before);
  });
});

describe('navrh-deska-sleduje-steny / 3.3 bod 2: výběžek do prostoru (kontrola DS2-1)', () => {
  it('navrh-deska-sleduje-steny / 3.3 bod 2: s výběžkem příčky jde Shift+klik po ose i vnějším líci', () => {
    const f = fixture();
    const [bottom] = room(f);
    f.line(vec(2000, 0), vec(2000, 1000), { referenceLine: 'axis' });
    const face = around(f, { loopOf: bottom });
    expect(m2(f, face)).toBeLessThan(12);
    const axis = around(f, { loopOf: bottom, reference: 'axis' });
    expect(box(f, axis)).toEqual([-150, -150, 4150, 3150]);
    expect(linked(f, axis)).toBe(4);
    const outer = around(f, { loopOf: bottom, reference: 'outerFace' });
    expect(box(f, outer)).toEqual([-300, -300, 4300, 3300]);
  });
});
