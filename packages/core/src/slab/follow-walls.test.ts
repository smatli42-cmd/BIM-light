// Deska sleduje stěny (návrh deska-sleduje-stěny 3.2 body 3, 5, 7, 8, 9; 3.4 migrace) a hlášený případ
// uživatele 2026-12-09: místnost ze stěn, podlaha a strop, posun stěny → obě desky se změní.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { parseProject, serializeProject } from '../persistence/project-file.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { putElements } from '../model/update.ts';
import { slabArea } from './geometry.ts';
import { followSlabs } from './link.ts';
import { getSlab } from './queries.ts';

const typeNamed = (f: Fixture, name: string) =>
  Object.values(f.model.slabTypes).find((t) => t.name === name)!.id;
const create = (f: Fixture, type: string, outline: Vec2[], extra: Record<string, unknown> = {}) =>
  f.run('slab.create', { storeyId: f.storeyId, typeId: typeNamed(f, type), outline, ...extra })[0]!;
const RECT = [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)];
const m2 = (f: Fixture, id: string) => Math.round(slabArea(getSlab(f.model, id)) / 1e4) / 100;
const linked = (f: Fixture, id: string) => (getSlab(f.model, id).edges ?? []).filter((e) => e.link).length;

describe('navrh-deska-sleduje-steny / 6: hlášený případ – podlaha a strop jdou s posunutou stěnou', () => {
  it('navrh-deska-sleduje-steny / 6: místnost ze stěn, podlaha a strop po lících, posun stěny → obě desky se změní', () => {
    const f = fixture();
    const [, , right] = room(f);
    const floor = create(f, 'Podlaha anhydrit 150', RECT);
    const h = f.model.storeys[f.storeyId]!.height;
    const ceiling = create(f, 'ŽB strop 250', RECT, { topOffset: h });
    f.run('wall.move', { wallIds: [right], vector: vec(1000, 0) });
    expect(m2(f, floor)).toBe(15);
    expect(m2(f, ceiling)).toBe(15);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 3: dotyk vazbu jen založí – stěna táhne hranu i po odjetí', () => {
    const f = fixture();
    const [, , right] = room(f);
    const floor = create(f, 'Podlaha anhydrit 150', RECT);
    f.run('wall.move', { wallIds: [right], vector: vec(1000, 0) });
    f.run('wall.move', { wallIds: [right], vector: vec(-2500, 0) });
    expect(m2(f, floor)).toBe(7.5);
    expect(linked(f, floor)).toBe(4);
  });
});

describe('navrh-deska-sleduje-steny / 3.2 bod 7: posun výběru se stěnami a deskou', () => {
  it('navrh-deska-sleduje-steny / 3.2 bod 7: celá místnost i s deskou → deska jde s ní, vazby drží', () => {
    const f = fixture();
    const walls = room(f);
    const floor = create(f, 'Podlaha anhydrit 150', RECT);
    f.run('selection.move', { wallIds: walls, slabIds: [floor], vector: vec(500, 700) });
    expect(getSlab(f.model, floor).outline[0]).toMatchObject({ x: 500, y: 700 });
    expect(linked(f, floor)).toBe(4);
    expect(m2(f, floor)).toBe(12);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 7: deska s jednou stěnou → deska se sama neposune, hranu táhne stěna', () => {
    const f = fixture();
    const [, , right] = room(f);
    const floor = create(f, 'Podlaha anhydrit 150', RECT);
    f.run('selection.move', { wallIds: [right], slabIds: [floor], vector: vec(1000, 0) });
    expect(Math.min(...getSlab(f.model, floor).outline.map((p) => p.x))).toBe(0);
    expect(m2(f, floor)).toBe(15);
    expect(linked(f, floor)).toBe(4);
  });
});

describe('navrh-deska-sleduje-steny / 3.2 bod 8: smazání a sloučení stěny', () => {
  it('navrh-deska-sleduje-steny / 3.2 bod 8: smazaná stěna uvolní hranu v poslední poloze s upozorněním', () => {
    const f = fixture();
    const [, , right] = room(f);
    const floor = create(f, 'Podlaha anhydrit 150', RECT);
    const r = f.editor.execute('selection.delete', { wallIds: [right] });
    expect(r.ok && r.notes?.join()).toMatch(/hrana zůstala v poslední poloze/);
    expect(m2(f, floor)).toBe(12);
    expect(linked(f, floor)).toBe(3);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 8: rozdělená a znovu sloučená stěna – hrana nese sloučenou stěnu', () => {
    const f = fixture();
    const [, top, right] = room(f);
    const floor = create(f, 'Podlaha anhydrit 150', RECT);
    const [b] = f.run('wall.split', { wallId: top, point: vec(1500, 3000) });
    const carried = () => (getSlab(f.model, floor).edges ?? []).flatMap((e) => e.link?.wallIds ?? []);
    expect(carried()).toContain(b);
    f.run('wall.deleteNode', { wallId: top, end: 'end' });
    expect(carried()).not.toContain(b);
    f.run('wall.move', { wallIds: [top], vector: vec(0, 500) });
    expect(m2(f, floor)).toBe(14);
    f.run('wall.move', { wallIds: [right], vector: vec(-1000, 0) });
    expect(m2(f, floor)).toBe(10.5);
  });
});

describe('navrh-deska-sleduje-steny / 3.2 bod 9: obrys nejde spočítat', () => {
  it('navrh-deska-sleduje-steny / 3.2 bod 9: deska drží poslední platný obrys, hlásí to a vazbu nemaže', () => {
    const f = fixture();
    // Dvě volné rovnoběžné stěny, deska mezi lící (horní a spodní hrana volné).
    const a = f.line(vec(0, -1000), vec(0, 4000), { referenceLine: 'axis' });
    const b = f.line(vec(4000, 4000), vec(4000, -1000), { referenceLine: 'axis' });
    const floor = create(f, 'Podlaha anhydrit 150', [
      vec(150, 0),
      vec(3850, 0),
      vec(3850, 3000),
      vec(150, 3000),
    ]);
    expect(linked(f, floor)).toBe(2);
    const r = f.editor.execute('wall.move', { wallIds: [b], vector: vec(-6000, 0) });
    expect(r.ok && r.notes?.join()).toMatch(/nejde spočítat/);
    expect(m2(f, floor)).toBe(11.1);
    expect(linked(f, floor)).toBe(2);
    f.run('wall.move', { wallIds: [b], vector: vec(6000, 0) });
    expect(m2(f, floor)).toBe(11.1);
    expect(a).toBeTruthy();
  });
});

describe('navrh-deska-sleduje-steny / 3.4: migrace 82 → 83 (základ 9)', () => {
  /** Uložený projekt verze 82: desky bez hran, se starou vazbou. */
  function v82(f: Fixture, links: Record<string, unknown>): string {
    const data = JSON.parse(serializeProject(f.model)) as Record<string, unknown>;
    const els = data['elements'] as Record<string, Record<string, unknown>>;
    for (const [id, link] of Object.entries(links)) {
      delete els[id]!['edges'];
      if (link) els[id]!['link'] = link;
      else delete els[id]!['link'];
    }
    return JSON.stringify({ ...data, schemaVersion: 82 });
  }

  it('navrh-deska-sleduje-steny / 3.4: starší desky (ruční, zamčené, podle stěn) se navážou dotykem, tvar zůstane', () => {
    const f = fixture();
    const walls = room(f);
    const manual = create(f, 'Podlaha anhydrit 150', RECT);
    const locked = create(f, 'ŽB strop 250', RECT);
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    const onRoom = () =>
      f.run('slab.create', {
        storeyId: f.storeyId,
        typeId: typeNamed(f, 'Podlaha anhydrit 150'),
        roomId,
      })[0]!;
    const byRoom = onRoom();
    const lockedRoom = onRoom();
    const text = v82(f, {
      [manual]: null,
      [locked]: { kind: 'walls', wallIds: walls, boundary: 'face', locked: true },
      [byRoom]: { kind: 'room', roomId },
      [lockedRoom]: { kind: 'room', roomId, locked: true },
    });
    const r = parseProject(text);
    if (!r.ok) throw new Error(r.error);
    for (const id of [manual, locked, lockedRoom]) {
      expect(getSlab(r.model, id).link).toBeUndefined();
      expect(getSlab(r.model, id).edges?.filter((e) => e.link)).toHaveLength(4);
      expect(getSlab(r.model, id).outline).toEqual(getSlab(f.model, id).outline);
    }
    expect(getSlab(r.model, byRoom).link).toEqual({ kind: 'room', roomId });
    expect(getSlab(r.model, byRoom).edges).toBeUndefined();
  });
});

describe('kontrola DS1a: neznámá úprava obrysu', () => {
  it('kontrola DS1a: příkaz změní počet bodů a hrany nechá – odpojená hrana (zámek) zůstane odpojená', () => {
    const f = fixture();
    room(f, 4000, 3000);
    const id = create(f, 'ŽB strop 250', RECT);
    f.run('slab.setEdgeLink', { slabId: id, edge: 0, wallId: null });
    const before = f.model;
    const s = getSlab(before, id);
    const outline = [s.outline[0]!, vec(2000, 0), ...s.outline.slice(1)];
    const after = followSlabs(before, putElements(before, [{ ...s, outline }]));
    const edges = getSlab(after, id).edges!;
    expect(edges.filter((e) => e.detached)).toHaveLength(2);
    expect(edges.filter((e) => e.link)).toHaveLength(3);
  });
});
