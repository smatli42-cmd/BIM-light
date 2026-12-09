// AI scénář (návrh deska-sleduje-stěny 3.4): místnost ze stěn → podlaha mnohoúhelníkem po lících a strop
// podle místnosti → změna délky a posun stěny → plochy desek = plocha místnosti; posun celé místnosti
// výběrem → vazby drží; odpojení hrany → posun stěny ji nechá. Jen JSON voláními nástrojů (základy 6, 15).
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface SlabRow {
  id: string;
  area: number;
  link: { kind: string } | null;
  edges: { linked: number; detached: number; total: number };
}
interface EdgeRow {
  edge: number;
  kind: string;
  wallIds?: string[];
  reference?: string;
}
interface EdgesRes {
  state: string;
  linked: number;
  edges: EdgeRow[];
}

describe('AI scénář: deska sleduje stěny (navrh-deska-sleduje-steny)', () => {
  it('navrh-deska-sleduje-steny / 3.4: podlaha a strop jdou se stěnami, odpojená hrana stojí', () => {
    const c = start();
    const [left, top, right] = room(c).map(must);
    if (!left || !top || !right) throw new Error('místnost');
    const types = c.ai.call<{ id: string; name: string }[]>('slabType.list');
    const typeOf = (n: string) => must(types.find((t) => t.name === n)).id;
    // Podlaha obkreslená po vnitřních lících (mnohoúhelník) – vazby dá dotyk.
    const [floor] = c.ai.call<string[]>('slab.create', {
      storeyId: c.storeyId,
      typeId: typeOf('Podlaha anhydrit 150'),
      outline: [
        { x: 0, y: 0 },
        { x: 6000, y: 0 },
        { x: 6000, y: 4000 },
        { x: 0, y: 4000 },
      ],
    });
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    // Strop podle místnosti (každá funkce desky, ne jen podlaha).
    const [ceiling] = c.ai.call<string[]>('slab.create', {
      storeyId: c.storeyId,
      typeId: typeOf('ŽB strop 250'),
      roomId,
    });
    const slab = (id?: string) => must(c.ai.call<SlabRow[]>('slab.list').find((s) => s.id === id));
    const edges = (id?: string) => c.ai.call<EdgesRes>('slab.edges', { slabId: id });
    const roomArea = () =>
      must(c.ai.call<{ id: string; area: number }[]>('room.list').find((r) => r.id === roomId)).area;
    expect(slab(floor).edges).toEqual({ linked: 4, detached: 0, total: 4 });
    expect(slab(ceiling).link).toMatchObject({ kind: 'room' });
    expect(c.ai.call<{ slabId: string }[]>('wall.slabs', { wallId: right }).map((r) => r.slabId)).toEqual([
      floor,
    ]);

    c.ai.call('wall.move', { wallIds: [right], vector: { x: 1000, y: 0 } });
    c.ai.call('wall.setLength', { wallId: left, end: 'end', length: 5000 });
    expect(roomArea()).toBe(35);
    expect(slab(floor).area).toBe(roomArea());
    expect(slab(ceiling).area).toBe(roomArea());

    // Celá místnost výběrem (stěny + podlaha): deska jde s nimi, vazby drží.
    const walls = c.ai.call<{ id: string }[]>('wall.list').map((w) => w.id);
    c.ai.call('selection.move', {
      wallIds: walls,
      slabIds: [floor],
      roomIds: [roomId],
      vector: { x: 0, y: 2000 },
    });
    expect(slab(floor).edges.linked).toBe(4);
    expect(edges(floor).state).toBe('ok');

    // Odpojená hrana stojí, ostatní jdou dál se stěnami.
    const topEdge = must(edges(floor).edges.find((e) => e.wallIds?.includes(top)));
    c.ai.call('slab.setEdgeLink', { slabId: floor, edge: topEdge.edge, wallId: null });
    c.ai.call('wall.move', { wallIds: [top], vector: { x: 0, y: 500 } });
    expect(slab(floor).area).toBe(35);
    expect(slab(floor).edges).toMatchObject({ linked: 3, detached: 1 });
    // Obnovení: hrana už stěny nedotýká, zůstane volná; navázat ji jde výslovně na stěnu.
    c.ai.call('slab.restoreLink', { slabId: floor, edge: topEdge.edge });
    expect(slab(floor).edges).toMatchObject({ linked: 3, detached: 0 });
    c.ai.call('slab.setEdgeLink', { slabId: floor, edge: topEdge.edge, wallId: top });
    expect(slab(floor).area).toBe(roomArea());
    expect(slab(ceiling).area).toBe(roomArea());
  });

  it('navrh-deska-sleduje-steny / 3.2 bod 4: nová stěna na uvolněné hraně ji znovu naváže (DS1b)', () => {
    const c = start();
    const [, , right] = room(c).map(must);
    const types = c.ai.call<{ id: string; name: string }[]>('slabType.list');
    const [floor] = c.ai.call<string[]>('slab.create', {
      storeyId: c.storeyId,
      typeId: must(types.find((t) => t.name === 'Podlaha anhydrit 150')).id,
      outline: [
        { x: 0, y: 0 },
        { x: 6000, y: 0 },
        { x: 6000, y: 4000 },
        { x: 0, y: 4000 },
      ],
    });
    const linked = () => must(c.ai.call<SlabRow[]>('slab.list').find((s) => s.id === floor)).edges.linked;
    c.ai.call('selection.delete', { wallIds: [right] });
    expect(linked()).toBe(3);
    // Stěna nakreslená podél volné hrany ji sama naváže; dotaz ukáže, co táhne.
    const [wall] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: { x: 6000, y: 0 }, end: { x: 6000, y: 4000 } },
    });
    expect(linked()).toBe(4);
    expect(c.ai.call<{ slabId: string }[]>('wall.slabs', { wallId: wall }).map((r) => r.slabId)).toEqual([
      floor,
    ]);
  });

  it('navrh-deska-sleduje-steny / 3.3: obvod jednou stěnou, reference hrany a obnovení jedné hrany (DS2)', () => {
    const c = start();
    const [left, , right] = room(c).map(must);
    const types = c.ai.call<{ id: string; name: string }[]>('slabType.list');
    // Strop po celém obvodu: stačí jedna stěna (jako Shift+klik v nástroji Deska).
    const [id] = c.ai.call<string[]>('slab.create', {
      storeyId: c.storeyId,
      typeId: must(types.find((t) => t.name === 'ŽB strop 250')).id,
      walls: { loopOf: right, point: { x: 3000, y: 2000 }, reference: 'axis' },
    });
    const area = () => must(c.ai.call<SlabRow[]>('slab.list').find((s) => s.id === id)).area;
    const edges = () => c.ai.call<EdgesRes>('slab.edges', { slabId: id });
    expect(edges().linked).toBe(4);
    expect(area()).toBe(27.09);
    const e = must(edges().edges.find((x) => x.wallIds?.includes(must(left))));
    c.ai.call('slab.setEdgeLink', { slabId: id, edge: e.edge, wallId: left, reference: 'face' });
    expect(must(edges().edges[e.edge]).reference).toBe('face');
    c.ai.call('slab.setEdgeLink', { slabId: id, edge: e.edge, wallId: null });
    c.ai.call('slab.restoreLink', { slabId: id, edge: e.edge });
    expect(edges().linked).toBe(4);
    expect(edges().edges.filter((x) => x.reference === 'axis')).toHaveLength(3);
  });
});
