// Deska sleduje stěny, etapa DS1b (návrh deska-sleduje-stěny 3.2 body 4, 8, 11): dotyk od stěny, rozdělení
// hrany při rozjetí částí rozdělené stěny, kopie se stěnami.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { putElements } from '../model/update.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { withoutEdgeLinks } from '../transform/storey-relink.ts';
import { slabArea } from './geometry.ts';
import { followSlabs } from './link.ts';
import { getSlab } from './queries.ts';

const RECT = [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)];
const create = (f: Fixture, outline: Vec2[] = RECT) =>
  f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: Object.values(f.model.slabTypes).find((t) => t.name === 'Podlaha anhydrit 150')!.id,
    outline,
  })[0]!;
const linked = (f: Fixture, id: string) => (getSlab(f.model, id).edges ?? []).filter((e) => e.link).length;
const m2 = (f: Fixture, id: string) => Math.round(slabArea(getSlab(f.model, id)) / 1e4) / 100;
const notes = (r: ReturnType<Fixture['editor']['execute']>) => (r.ok ? (r.notes ?? []).join(' | ') : '');

describe('navrh-deska-sleduje-steny / 3.2 bod 4: dotyk od stěny', () => {
  it('navrh-deska-sleduje-steny / 3.2 bod 4: nová stěna na volné hraně ji naváže, hlásí to a tvar nezmění', () => {
    const f = fixture();
    const id = create(f);
    expect(linked(f, id)).toBe(0);
    const r = f.editor.execute('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'line', start: vec(4000, 0), end: vec(4000, 3000) },
    });
    expect(r.ok).toBe(true);
    expect(linked(f, id)).toBe(1);
    expect(notes(r)).toMatch(/navázáno 1 hran/);
    expect(m2(f, id)).toBe(12);
    // Stěna teď hranu táhne.
    const [wallId] = (r.ok ? r.created : []) as string[];
    f.run('wall.move', { wallIds: [wallId], vector: vec(1000, 0) });
    expect(m2(f, id)).toBe(15);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 4: posunutá stěna, která se hrany dotkla, ji naváže', () => {
    const f = fixture();
    const id = create(f);
    const w = f.line(vec(4500, 0), vec(4500, 3000));
    expect(linked(f, id)).toBe(0);
    f.run('wall.move', { wallIds: [w], vector: vec(-500, 0) });
    expect(linked(f, id)).toBe(1);
    f.run('wall.move', { wallIds: [w], vector: vec(500, 0) });
    expect(m2(f, id)).toBe(13.5);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 4: prodloužená stěna, která předtím měla jen bodový dotyk, hranu naváže', () => {
    const f = fixture();
    const id = create(f);
    // Stěna končí těsně u rohu desky: překryv po délce 50 mm = dotyk jen v bodě.
    const w = f.line(vec(4000, 2950), vec(4000, 5000));
    expect(linked(f, id)).toBe(0);
    f.run('wall.moveEndpoint', { wallId: w, end: 'start', point: vec(4000, 500) });
    expect(linked(f, id)).toBe(1);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 4: stěna, které se deska dotýká jen v bodě, hranu nenaváže', () => {
    const f = fixture();
    const id = create(f);
    f.line(vec(4000, 3000), vec(4000, 5000));
    expect(linked(f, id)).toBe(0);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 6: odpojenou hranu dotyk nové stěny znovu nenaváže', () => {
    const f = fixture();
    const walls = room(f);
    const id = create(f);
    f.run('slab.setEdgeLink', { slabId: id, edge: 1, wallId: null });
    const top = f.wall(walls[1]);
    f.run('selection.delete', { wallIds: [top.id] });
    f.line(vec(0, 3000), vec(4000, 3000));
    const edges = getSlab(f.model, id).edges!;
    expect(edges[1]?.detached).toBe(true);
    expect(edges[1]?.link).toBeUndefined();
    expect(linked(f, id)).toBe(3);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 8: smazaná stěna uvolní hranu a stejná nová stěna ji naváže zpět', () => {
    const f = fixture();
    const [, , right] = room(f);
    const id = create(f);
    f.run('selection.delete', { wallIds: [right] });
    expect(linked(f, id)).toBe(3);
    f.line(vec(4000, 0), vec(4000, 3000));
    expect(linked(f, id)).toBe(4);
  });
});

describe('navrh-deska-sleduje-steny / 3.2 bod 8: hrana se rozdělí, když se části rozjedou', () => {
  it('navrh-deska-sleduje-steny / 3.2 bod 8: posun části rozdělené stěny (rohy se táhnou) rozdělí hranu, nový roh', () => {
    const f = fixture();
    const [, top] = room(f);
    const id = create(f);
    const [b] = f.run('wall.split', { wallId: top, point: vec(1500, 3000) });
    expect(getSlab(f.model, id).edges).toHaveLength(4);
    const r = f.editor.execute('wall.move', { wallIds: [b], vector: vec(0, -500) });
    expect(notes(r)).toMatch(/rozdělila na 2/);
    const s = getSlab(f.model, id);
    expect(s.edges).toHaveLength(5);
    expect(s.outline).toHaveLength(5);
    expect(linked(f, id)).toBe(5);
    expect(m2(f, id)).toBeLessThan(12);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 8: rovnoběžné rozjetí částí (bez napojení) – mezi hranami vznikne volný schod', () => {
    const f = fixture();
    const [, top] = room(f);
    const id = create(f);
    const [b] = f.run('wall.split', { wallId: top, point: vec(1500, 3000) });
    const wb = f.wall(b!);
    const down = (p: Vec2) => vec(p.x, p.y - 500);
    const path = { kind: 'line' as const, start: down(wb.path.start), end: down(wb.path.end) };
    const before = f.model;
    const after = putElements(before, [{ ...wb, path }]);
    const notes: string[] = [];
    const m = followSlabs(before, after, notes);
    const s = getSlab(m, id);
    expect(s.edges).toHaveLength(6);
    expect(s.outline).toHaveLength(6);
    expect(s.edges?.filter((e) => !e.link && !e.detached)).toHaveLength(1);
    expect(slabArea(s) / 1e6).toBeCloseTo(10.75, 2);
  });
});

describe('navrh-deska-sleduje-steny / 3.2 bod 11: kopie výběru', () => {
  it('navrh-deska-sleduje-steny / 3.2 bod 11: kopie desky i se stěnami jde za kopiemi stěn, ne za původními', () => {
    const f = fixture();
    const walls = room(f);
    const id = create(f);
    const made = f.run('selection.copy', { wallIds: walls, slabIds: [id], vector: { x: 10000, y: 0, z: 0 } });
    const copyId = made.find((m) => f.model.elements[m]?.category === 'slab') as string;
    const copyWalls = made.filter((m) => f.model.elements[m]?.category === 'wall');
    const ids = (getSlab(f.model, copyId).edges ?? []).flatMap((e) => e.link?.wallIds ?? []);
    expect(ids).toHaveLength(4);
    expect(ids.every((w) => copyWalls.includes(w))).toBe(true);
    f.run('wall.move', { wallIds: [walls[2]!], vector: vec(1000, 0) });
    expect(m2(f, copyId)).toBe(12);
    expect(m2(f, id)).toBe(15);
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 11: kopie samotné desky na jiné podlaží – bez vazby na stěny původního podlaží', () => {
    const f = fixture();
    room(f);
    const id = create(f);
    const [upper] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [copyId] = f.run('selection.copy', {
      slabIds: [id],
      vector: { x: 0, y: 0, z: 0 },
      storeyId: upper,
    });
    expect(getSlab(f.model, copyId as string).edges?.filter((e) => e.link)).toHaveLength(0);
  });
});

describe('kontrola DS1a-1: celistvost hran desky', () => {
  it('kontrola DS1a-1: počet úseček hran nesedí s obrysem nebo má deska vazbu na místnost i hrany → chyba celistvosti', () => {
    const f = fixture();
    room(f);
    const id = create(f);
    const s = getSlab(f.model, id);
    const bad = putElements(f.model, [{ ...s, edges: s.edges!.slice(1) }]);
    expect(checkIntegrity(bad, { errorsOnly: true }).map((i) => i.kind)).toContain('malformed');
    const both = putElements(f.model, [{ ...s, link: { kind: 'room' as const, roomId: 'x' } }]);
    expect(checkIntegrity(both, { errorsOnly: true }).map((i) => i.kind)).toContain('malformed');
    expect(checkIntegrity(f.model, { errorsOnly: true })).toEqual([]);
  });
});

describe('kontrola DS1b: kopie hrany s víc stěnami', () => {
  it('kontrola DS1b: hrana se dvěma stěnami, z nichž se jedna nekopíruje, si nechá zkopírovanou', () => {
    const link = { wallIds: ['a', 'b'], reference: 'face', offset: 0, side: 1 };
    const rec = { edges: [{ link }, { segments: 2, link: { ...link, wallIds: ['c'] } }, {}] };
    const out = withoutEdgeLinks(rec, ['edges[0].link.wallIds[0]', 'edges[1].link.wallIds[0]']);
    expect(out['edges']).toEqual([{ link: { ...link, wallIds: ['b'] } }, {}, {}, {}]);
  });
});
