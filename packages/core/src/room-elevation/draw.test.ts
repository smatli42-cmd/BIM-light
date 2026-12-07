import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { roomElevationList } from '../queries/room-elevations.ts';
import { drawRoomElevation } from './draw.ts';
import { testBath } from './test-room.ts';

function setup(detail?: 'coarse' | 'medium' | 'fine') {
  const f = fixture();
  const bath = testBath(f);
  const [id] = f.run('roomElevation.create', { roomId: bath.roomId });
  if (detail) f.run('roomElevation.update', { roomElevationId: id, detail });
  return { f, id: id as string, ...bath };
}
const roles = (f: Fixture, id: string) => drawRoomElevation(f.model, id).primitives.map((p) => p.source.role);
const count = (f: Fixture, id: string, role: string) => roles(f, id).filter((r) => r === role).length;
const texts = (f: Fixture, id: string) =>
  drawRoomElevation(f.model, id).primitives.flatMap((p) => (p.kind === 'text' ? [p.text] : []));

describe('rozhodnuti-prvky-stavby / 9 spárořez: kresba výkresu obkladu', () => {
  it('základ 5: hrubá = zóny, otvory, kóty bez spár; střední + spáry a počátek; jemná + rozměry řezů', () => {
    const coarse = setup('coarse');
    expect(count(coarse.f, coarse.id, 'spárořez')).toBe(0);
    expect(count(coarse.f, coarse.id, 'zóna úpravy')).toBeGreaterThan(0);
    expect(count(coarse.f, coarse.id, 'otvor')).toBe(2);
    expect(count(coarse.f, coarse.id, 'kótovací čára')).toBeGreaterThan(0);
    const medium = setup('medium');
    expect(count(medium.f, medium.id, 'spárořez')).toBeGreaterThan(50);
    expect(count(medium.f, medium.id, 'počátek spárořezu')).toBeGreaterThan(0);
    expect(count(medium.f, medium.id, 'rozměr řezu')).toBe(0);
    const fine = setup('fine');
    expect(count(fine.f, fine.id, 'rozměr řezu')).toBeGreaterThan(0);
  });

  it('nadpisy pohledů A–D, podlaha, strop zrcadlově a legenda s formátem a počty', () => {
    const { f, id } = setup();
    const t = texts(f, id);
    for (const s of [
      'Pohled A',
      'Pohled D',
      'Podlaha',
      'Strop – pohled nahoru (zrcadlově)',
      'Legenda úprav povrchů',
    ])
      expect(t).toContain(s);
    for (const s of ['Obklad 300×600 bílý', '300×600 mm', 'Malba bílá', 'Značka', 'Úzké řezy'])
      expect(t).toContain(s);
  });

  it('kóty: výšky zón 100 a 2 000 a délka stěny 3 000', () => {
    const { f, id } = setup();
    const t = texts(f, id).map((s) => s.replace(/\s/g, ''));
    expect(t).toContain('100');
    expect(t).toContain('2000');
    expect(t).toContain('3000');
  });

  it('rozhodnutí uživatele 2026-12-07 / 3: úzké řezy se ve výchozím stavu nezvýrazní; zapnuté ano a posun počátku je odstraní', () => {
    const { f, id, north, roomId } = setup();
    f.run('covering.setOrigin', {
      roomId,
      place: 'wall',
      wallId: north,
      side: sideOf(f, id, north),
      offset: { x: 280, y: 0 },
    });
    expect(count(f, id, 'úzký řez')).toBe(0);
    expect(roomElevationList.run(f.model, {})).toEqual(
      expect.arrayContaining([expect.objectContaining({ id, narrowCuts: false })]),
    );
    f.run('roomElevation.update', { roomElevationId: id, narrowCuts: true });
    const narrow = count(f, id, 'úzký řez');
    expect(narrow).toBeGreaterThan(0);
    f.run('covering.setOrigin', {
      roomId,
      place: 'wall',
      wallId: north,
      side: sideOf(f, id, north),
      offset: { x: 150, y: 0 },
    });
    expect(count(f, id, 'úzký řez')).toBeLessThan(narrow);
  });

  it('jedna stěna: jen její panel; smazaná místnost smaže i pohled', () => {
    const { f, id, roomId, north } = setup();
    const [one] = f.run('roomElevation.create', { roomId, wallId: north, side: sideOf(f, id, north) });
    expect(texts(f, one!)).toContain('Pohled A');
    expect(texts(f, one!)).not.toContain('Pohled B');
    expect(f.model.roomElevations[one!]!.name).toBe('1.01 Koupelna – pohled A');
    f.run('room.delete', { roomIds: [roomId] });
    expect(f.model.roomElevations).toEqual({});
  });
});

function sideOf(f: Fixture, id: string, wallId: string): string {
  const r = f.editor.query('roomElevation.list', {});
  if (!r.ok) throw new Error(r.error.message);
  const list = r.data as { id: string; panels: { wallId?: string; side?: string }[] }[];
  return list.find((e) => e.id === id)!.panels.find((p) => p.wallId === wallId)!.side!;
}
