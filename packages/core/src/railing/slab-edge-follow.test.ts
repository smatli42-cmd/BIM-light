// Revize 25-1: úsek zábradlí po hraně desky je uložený čísly bodů obrysu. Po úpravě obrysu (bod přibyl,
// ubyl, obrys začíná jinde, deska se zrcadlí) musí zábradlí zůstat na stejných hranách, ne na stejných číslech.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import type { Slab } from '../slab/types.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { slabEdgePoints } from './path.ts';

const A = vec(0, 0);
const B = vec(3000, 0);
const C = vec(3000, 1500);
const D = vec(0, 1500);

/** Balkon 3000 × 1500 a zábradlí po hranách B → C → D (dvě hrany). */
function setup(outline: Vec2[] = [A, B, C, D], path: [Vec2, Vec2] = [B, D]) {
  const f = fixture();
  const typeId = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'floor')!.id;
  const [slabId = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId, outline });
  const at = (p: Vec2) => slab(f, slabId).outline.findIndex((q) => q.x === p.x && q.y === p.y);
  const seg = { kind: 'slab-edge', slabId, from: at(path[0]), to: at(path[1]) };
  const [railingId = ''] = f.run('railing.create', { segments: [seg] });
  return { f, slabId, railingId };
}
const slab = (f: Fixture, id: string) => f.model.elements[id] as Slab;
/** Body hran, po kterých zábradlí vede (ve světě), zaokrouhlené. */
function route(f: Fixture, railingId: string): number[][] {
  const s = f.model.railings[railingId]?.segments[0];
  if (s?.kind !== 'slab-edge') return [];
  const pts = slabEdgePoints(slab(f, s.slabId).outline, s.from, s.to);
  return pts.map((p) => [Math.round(p.x) + 0, Math.round(p.y) + 0]);
}
const xy = (...pts: Vec2[]) => pts.map((p) => [p.x, p.y]);

describe('revize 25-1: zábradlí na hraně desky po úpravě obrysu', () => {
  it('revize 25-1: bod přidaný do obrysu před úsekem zábradlí hrany neposune', () => {
    const { f, slabId, railingId } = setup();
    f.run('slab.setOutline', { slabId, outline: [A, vec(1500, 0), B, C, D] });
    expect(route(f, railingId)).toEqual(xy(B, C, D));
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 25-1: bod přidaný uvnitř úseku do zábradlí patří', () => {
    const { f, slabId, railingId } = setup();
    f.run('slab.setOutline', { slabId, outline: [A, B, vec(3500, 750), C, D] });
    expect(route(f, railingId)).toEqual(xy(B, vec(3500, 750), C, D));
  });

  it('revize 25-1: obrys zadaný od jiného bodu a po směru hodin nechá zábradlí na místě', () => {
    const { f, slabId, railingId } = setup();
    f.run('slab.setOutline', { slabId, outline: [C, B, A, D] });
    expect(route(f, railingId)).toEqual(xy(B, C, D));
  });

  it('revize 25-1: ubraný bod mimo úsek zábradlí hrany neposune', () => {
    const { f, slabId, railingId } = setup([A, vec(1500, 0), B, C, D]);
    f.run('slab.setOutline', { slabId, outline: [A, B, C, D] });
    expect(route(f, railingId)).toEqual(xy(B, C, D));
  });

  it('revize 25-1: ubraný koncový bod úseku – zábradlí skončí u nejbližšího zbylého bodu úseku', () => {
    const { f, slabId, railingId } = setup([A, B, C, D, vec(-500, 750)], [B, D]);
    f.run('slab.setOutline', { slabId, outline: [A, B, C, vec(-500, 750)] });
    expect(route(f, railingId)).toEqual(xy(B, C));
  });

  it('revize 25-1: posun bodu a posun desky čísla nemění, zábradlí jde s deskou', () => {
    const { f, slabId, railingId } = setup();
    const i = slab(f, slabId).outline.findIndex((q) => q.x === C.x && q.y === C.y);
    f.run('slab.moveVertex', { slabId, index: i, point: vec(3600, 1800) });
    expect(route(f, railingId)).toEqual(xy(B, vec(3600, 1800), D));
    f.run('slab.move', { slabIds: [slabId], vector: vec(10000, 500) });
    expect(route(f, railingId)).toEqual(xy(vec(13000, 500), vec(13600, 2300), vec(10000, 2000)));
  });

  it('revize 25-1: zrcadlení desky na místě – zábradlí zůstane na zrcadlových hranách', () => {
    const { f, slabId, railingId } = setup();
    f.run('selection.transform', { slabIds: [slabId], mirror: { a: vec(5000, 0), b: vec(5000, 1000) } });
    const got = route(f, railingId);
    // Směr trasy se zrcadlením obrátí (obrys zůstává proti směru hodin): D' → C' → B'.
    expect(got).toEqual(xy(vec(10000, 1500), vec(7000, 1500), vec(7000, 0)));
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 25-1: zrcadlová kopie desky se zábradlím – kopie zábradlí na zrcadlových hranách kopie', () => {
    const { f, slabId, railingId } = setup();
    const made = f.run('selection.transform', {
      slabIds: [slabId],
      railingIds: [railingId],
      mirror: { a: vec(5000, 0), b: vec(5000, 1000) },
      copy: true,
    });
    const copy = made.find((id) => f.model.railings[id]) ?? '';
    expect(route(f, copy)).toEqual(xy(vec(10000, 1500), vec(7000, 1500), vec(7000, 0)));
    expect(route(f, railingId)).toEqual(xy(B, C, D));
  });

  it('revize 25-1: úsek, jehož hrany z obrysu zmizely, zanikne a příkaz to ohlásí', () => {
    const { f, slabId, railingId } = setup([A, B, vec(3500, 750), C, D], [B, vec(3500, 750)]);
    const r = f.editor.execute('slab.setOutline', { slabId, outline: [A, C, D] });
    expect(r.ok ? '' : r.error.message).toBe('');
    expect(f.model.railings[railingId]).toBeUndefined();
    expect(r.ok && r.notes).toEqual(['Zábradlí na hraně desky zaniklo s hranou (Zpět ho vrátí).']);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
  it('revize 25-1: deska vázaná na stěny – po posunu stěny jde zábradlí dál po téže hraně', () => {
    const f = fixture();
    const walls = room(f, 4000, 3000);
    const typeId = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'structure')!.id;
    const [slabId = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId, walls: { wallIds: walls } });
    // Hrana u třetí stěny (x = 4000, vnitřní líc) – najdu ji podle polohy a po posunu stěny znovu.
    const edgeAt = (x: number) => {
      const o = slab(f, slabId).outline;
      return o.findIndex((p, i) => Math.abs(p.x - x) < 400 && Math.abs(o[(i + 1) % o.length]!.x - x) < 400);
    };
    const from = edgeAt(4000);
    const n = slab(f, slabId).outline.length;
    const [railingId = ''] = f.run('railing.create', {
      segments: [{ kind: 'slab-edge', slabId, from, to: (from + 1) % n }],
    });
    f.run('wall.move', { wallIds: [walls[2]], vector: vec(6000, 0) });
    const got = route(f, railingId);
    expect(got).toHaveLength(2);
    for (const p of got) expect(Math.abs(p[0]! - 10000)).toBeLessThan(400);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('R1204-1: podlaha podle místnosti – přibudou body obrysu, zábradlí zůstane na své hraně', () => {
    const f = fixture();
    const walls = room(f, 4000, 3000);
    const roomId = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) })[0]!;
    const typeId = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'floor')!.id;
    const [slabId = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId, roomId });
    const o = slab(f, slabId).outline;
    const from = o.findIndex((p, i) => p.x > 3500 && o[(i + 1) % o.length]!.x > 3500);
    const seg = { kind: 'slab-edge', slabId, from, to: (from + 1) % o.length };
    const [railingId = ''] = f.run('railing.create', { segments: [seg] });
    // Spodní stěna se rozdělí a levá část ustoupí – obrys místnosti dostane schod (víc bodů).
    const [left = ''] = f.run('wall.split', { wallId: walls[3], point: vec(2000, 0) });
    f.run('wall.move', { wallIds: [left], vector: vec(0, -500) });
    expect(slab(f, slabId).outline.length).toBeGreaterThan(o.length);
    for (const p of route(f, railingId)) expect(p[0]).toBeGreaterThan(3500);
  });

  it('fronta K8-2 / revize 25-1: zrcadlení desky podle osy v její hraně – zábradlí na zrcadlových hranách', () => {
    const { f, slabId, railingId } = setup();
    // Osa x = 3000 prochází body B a C, ty zůstanou na místě; A a D přejdou na x = 6000.
    f.run('selection.transform', { slabIds: [slabId], mirror: { a: B, b: C } });
    expect(route(f, railingId)).toEqual(xy(vec(6000, 1500), C, B));
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});
