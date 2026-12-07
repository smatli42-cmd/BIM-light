import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { originSnaps, snapOrigin } from './origin-snaps.ts';
import { elevationOrigins, moveOrigin, originUnder } from './origins.ts';
import { testBath } from './test-room.ts';

function setup() {
  const f = fixture();
  const bath = testBath(f);
  const [id] = f.run('roomElevation.create', { roomId: bath.roomId });
  const room = () => f.model.rooms[bath.roomId]!;
  const wallA = () =>
    elevationOrigins(f.model, id!).find((o) => o.panel.mark === 'A' && o.key.includes(':'))!;
  return { f, id: id!, room, wallA, ...bath };
}

describe('připomínky výkres obkladu 2026-12-07 / B: přichycení počátku spárořezu', () => {
  it('B1: body stěny s oknem – rohy, střed, osa a hrany okna, parapet, hrany zón (shoda jen jednou)', () => {
    const { room, wallA } = setup();
    const p = wallA().panel;
    const s = originSnaps(room(), p);
    const labels = (l: readonly { label: string }[]) => l.map((x) => x.label);
    expect(labels(s.u)).toEqual(
      expect.arrayContaining(['roh stěny', 'střed stěny', 'osa otvoru', 'hrana otvoru']),
    );
    expect(labels(s.v)).toEqual(expect.arrayContaining(['podlaha', 'strop', 'parapet', 'hrana zóny']));
    expect(s.v.find((x) => x.label === 'parapet')!.value).toBeCloseTo(1500);
    // Nadpraží 2 100 = hrana obkladu 2 100: jeden bod, popisek hrany zóny (první vyhrává).
    expect(s.v.filter((x) => x.label === 'hrana zóny').map((x) => x.value)).toEqual([100, 2100]);
    expect(s.v.find((x) => x.label === 'nadpraží')).toBeUndefined();
    const axis = s.u.find((x) => x.label === 'osa otvoru')!.value;
    const o = p.openings[0]!;
    expect(axis).toBeCloseTo((o.u0 + o.u1) / 2);
  });

  it('B2: každá osa se přichytí zvlášť v dosahu; mimo dosah zůstane volně', () => {
    const snaps = { u: [{ value: 0, label: 'roh' }], v: [{ value: 100, label: 'hrana zóny' }] };
    const r = snapOrigin(snaps, { x: 6, y: 300 }, 10);
    expect(r.point).toEqual({ x: 0, y: 300 });
    expect(r.u?.label).toBe('roh');
    expect(r.v).toBeNull();
  });

  it('B3: přesun na osu okna × hranu soklu = covering.setOrigin, počátek tam opravdu je', () => {
    const { f, room, wallA } = setup();
    const a = wallA();
    const s = originSnaps(room(), a.panel);
    const axis = s.u.find((x) => x.label === 'osa otvoru')!.value;
    const target = { x: axis + 20 + a.panel.dx, y: 100 + 15 + a.panel.dy };
    const m = moveOrigin(room(), a, target, 40);
    expect(m.snapped.u?.label).toBe('osa otvoru');
    expect(m.snapped.v?.label).toBe('hrana zóny');
    f.run('covering.setOrigin', m.params);
    const now = wallA();
    // Na osu okna × hranu soklu přijde křížení spár (křížek), rozhodnutí uživatele 2026-12-07 / 1.
    expect(now.cross.x).toBeCloseTo(axis);
    expect(now.cross.y).toBeCloseTo(100);
    // Bez přichycení (Alt): přesně na bod.
    const free = moveOrigin(room(), now, { x: target.x, y: target.y }, 0);
    expect(free.snapped.u).toBeNull();
  });

  it('B4: originUnder najde počátek panelu pod kliknutým bodem, mimo panely nic', () => {
    const { f, id, wallA } = setup();
    const a = wallA();
    const inside = { x: a.panel.dx + a.panel.box.u0 + 50, y: a.panel.dy + 500 };
    expect(originUnder(f.model, id, inside)?.panel.key).toBe(a.panel.key);
    expect(originUnder(f.model, id, { x: -1e6, y: -1e6 })).toBeNull();
  });

  it('B5: covering.setOrigin s at = bod roviny dá křížení spár do bodu (posun se dopočítá); offset i at chyba', () => {
    const { f, id, roomId, wallA } = setup();
    const a = wallA();
    const { wallId, side } = a.panel;
    f.run('covering.setOrigin', { roomId, place: 'wall', wallId, side, at: { x: 700, y: 100 } });
    // Bod na hraně soklu a obkladu: posun dostane větší část (obklad), sokl má dál svůj počátek.
    const parts = elevationOrigins(f.model, id).filter((o) => o.panel.key === a.panel.key);
    expect(parts.map((o) => o.cross)).toContainEqual({ x: 700, y: 100 });
    expect(parts.find((o) => o.cross.x === 700)?.bounds?.v0).toBeCloseTo(100);
    const both = f.editor.execute('covering.setOrigin', {
      roomId,
      place: 'floor',
      offset: { x: 1, y: 1 },
      at: { x: 1, y: 1 },
    });
    expect(both.ok).toBe(false);
    f.run('covering.setOrigin', { roomId, place: 'floor', at: { x: 300, y: 300 } });
    const q = f.editor.query('covering.originPoints', { roomId, place: 'floor' });
    if (!q.ok) throw new Error(q.error.message);
    expect((q.data as { cross: { x: number; y: number } }[])[0]!.cross).toEqual({ x: 300, y: 300 });
  });
});
