// D3b – dělení podlahy a stropu myší (akceptační list D3b): nástroj Dělit podlahu v půdorysu, výběr dílu
// podlahy klikem ve vybrané místnosti, Delete, a výběr dílu podlahy / stropu ve výkresu obkladu .
import {
  buildSample,
  elevationParts,
  findSample,
  floorPartAt,
  floorPlanParts,
  itemOutline,
  sequentialIds,
  viewPanels,
  type Vec2,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { ElevationInput } from '../../ui/room-elevation/elevation-input.ts';
import type { PointerInfo } from '../types.ts';
import { floorPickShown } from '../../ui/infobox/FloorDivide.tsx';
import { deleteFloorPick, pressFloorPart } from './select/room-modes.ts';

function setup() {
  const s = new Session(buildSample(findSample('deleni-podlahy')!, sequentialIds()));
  const room = Object.values(s.model.rooms).find((r) => r.coverings?.divisions?.['floor'])!;
  s.selection.only('roomIds', [room.id]);
  const parts = () => floorPlanParts(s.model, s.model.rooms[room.id]!);
  return { s, room, parts };
}

const at = (world: Vec2, o: Partial<PointerInfo> = {}): PointerInfo => ({
  screen: { x: 0, y: 0 },
  world,
  button: 0,
  shift: false,
  ctrl: false,
  alt: true,
  ...o,
});

/** Střed obálky dílu (bod uvnitř obdélníkového dílu). */
const mid = (p: { rects: readonly { x0: number; x1: number; y0: number; y1: number }[] }): Vec2 => {
  const r = p.rects[0]!;
  return { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 };
};

describe('D3b / Dělit podlahu v půdorysu', () => {
  it('D3b-1: klik svisle do velkého dílu = covering.divide floor, díl přibude, nástroj zpět na Výběr, Zpět', () => {
    const { s, parts } = setup();
    const big = parts().sort(
      (a, b) => b.rects[0]!.x1 - b.rects[0]!.x0 - (a.rects[0]!.x1 - a.rects[0]!.x0),
    )[0]!;
    s.floorDivideDir = 'v';
    s.setTool('floorDivide');
    const p = mid(big);
    s.tool.move(at(p));
    expect(s.tool.overlay().lines).toHaveLength(1);
    s.tool.down(at(p));
    expect(parts()).toHaveLength(3);
    expect(s.tool.id).toBe('select');
    s.undo();
    expect(parts()).toHaveLength(2);
  });

  it('D3b-2: mezerník přepne směr svisle → vodorovně → šikmo; Shift = čára přes celou podlahu', () => {
    const { s, parts } = setup();
    s.floorDivideDir = 'v';
    s.setTool('floorDivide');
    const key = { key: ' ', shift: false, ctrl: false, alt: false };
    s.tool.key(key);
    expect(s.floorDivideDir).toBe('h');
    const p = mid(parts()[0]!);
    s.tool.down(at(p, { shift: true }));
    expect(parts()).toHaveLength(4);
    s.setTool('floorDivide');
    s.tool.key(key);
    s.tool.key(key);
    expect(s.floorDivideDir).toBe('v');
  });

  it('D3b-4: šikmo dva body = covering.divide dir free', () => {
    const { s, room, parts } = setup();
    s.floorDivideDir = 'free';
    s.setTool('floorDivide');
    const b = parts()[0]!.rects[0]!;
    s.tool.down(at({ x: b.x0 + 100, y: b.y0 + 100 }));
    s.tool.move(at({ x: b.x0 + 700, y: b.y0 + 900 }));
    s.tool.down(at({ x: b.x0 + 700, y: b.y0 + 900 }));
    const div = s.model.rooms[room.id]!.coverings!.divisions!['floor']!;
    expect(div.dividers.some((d) => d.dir === 'free')).toBe(true);
  });

  it('D3b-5: klik do dílu ve vybrané místnosti vybere díl, Shift přidá druhý; Delete zruší dělení, místnost zůstane', () => {
    const { s, room, parts } = setup();
    const [a, b] = parts();
    expect(pressFloorPart(s, at(mid(a!)))).toBe(true);
    expect(s.selection.flat).toMatchObject({ place: 'floor', region: a!.part.id });
    pressFloorPart(s, at(mid(b!), { shift: true }));
    expect(s.selection.flat?.parts).toEqual([b!.part.id]);
    expect(deleteFloorPick(s)).toBe(true);
    expect(s.model.rooms[room.id]).toBeDefined();
    expect(parts()).toHaveLength(0);
  });
});

describe('D3b / kontrola rozdílu', () => {
  it('D3b kontrola 1: klik na nábytek ve vybrané místnosti vybere nábytek, ne díl podlahy', () => {
    const { s, room, parts } = setup();
    // Kousek od rohu dílu (uprostřed místnosti je razítko).
    const r = parts()[0]!.rects[0]!;
    const p = { x: r.x0 + 400, y: r.y0 + 400 };
    expect(s.run('item.place', { template: 'chair', storeyId: room.storeyId, point: p }).ok).toBe(true);
    s.selection.only('roomIds', [room.id]);
    // Klik doprostřed obrysu židle (bod vložení je na její hraně).
    const o = itemOutline(s.model, Object.values(s.model.items)[0]!);
    const c = { x: o.reduce((a, q) => a + q.x, 0) / o.length, y: o.reduce((a, q) => a + q.y, 0) / o.length };
    expect(floorPartAt(s.model, room, c)).not.toBeNull();
    s.setTool('select');
    s.tool.down(at(c, { alt: false }));
    s.tool.up(at(c, { alt: false }));
    expect(s.selection.flat).toBeNull();
    expect(s.selection.of('itemIds')).toHaveLength(1);
  });

  it('D3b kontrola 2: po Zpět zmizí díl z výběru; Delete pak místnost nesmaže omylem díl, ale výběr se uklidí', () => {
    const { s, room, parts } = setup();
    s.floorDivideDir = 'v';
    s.setTool('floorDivide');
    const before = parts().map((x) => x.part.id);
    s.tool.down(at(mid(parts()[0]!)));
    const fresh = parts().find((x) => !before.includes(x.part.id))!;
    pressFloorPart(s, at(mid(fresh)));
    expect(s.selection.flat?.region).toBe(fresh.part.id);
    s.undo();
    expect(s.selection.flat).toBeNull();
    expect(s.model.rooms[room.id]).toBeDefined();
  });

  it('D3b CI e2e: info box místnosti ukáže panel jen dílu podlahy, ne dílu stěny ani stropu (panel by byl dvakrát)', () => {
    const { s, room, parts } = setup();
    const wall = Object.keys(room.coverings?.divisions ?? {}).find((k) => k.includes(':'));
    s.selection.face = wall
      ? { roomId: room.id, wallId: wall.split(':')[0]!, side: 'ref', region: 'p1' }
      : { roomId: room.id, wallId: 'x', side: 'ref', region: 'p1' };
    expect(floorPickShown(s, room)).toBeNull();
    s.selection.flat = { roomId: room.id, place: 'ceiling', region: 'p1' };
    expect(floorPickShown(s, room)).toBeNull();
    pressFloorPart(s, at(mid(parts()[0]!)));
    expect(floorPickShown(s, room)).toBe('part');
  });

  it('D3b kontrola 3: štětec z výkresu obkladu v půdorysu díl neobarví, jen vybere', () => {
    const { s, parts } = setup();
    const a = parts()[0]!;
    s.elevationEdit.brush = 'cov-paint-white';
    pressFloorPart(s, at(mid(a)));
    expect(parts()[0]!.part.typeId).toBe(a.part.typeId);
    expect(s.selection.flat?.region).toBe(a.part.id);
  });
});

describe('D3b / díly podlahy a stropu ve výkresu obkladu', () => {
  it('D3b-6: klik do dílu stropu vybere díl stropu (panel vpravo), štětec ho obarví', () => {
    const { s, room } = setup();
    const e = Object.values(s.model.roomElevations).find((x) => x.roomId === room.id && x.face === null);
    const made = e ? null : s.run('roomElevation.create', { roomId: room.id });
    const id = e?.id ?? (made?.ok ? made.created[0]! : '');
    const v = new Viewport();
    v.resize(1600, 1000);
    v.zoomToBox(-2000, -12000, 16000, 3000, 20);
    const input = new ElevationInput(s, id, v);
    const el = s.model.roomElevations[id]!;
    const ceiling = viewPanels(s.model, s.model.rooms[room.id]!, el).find((p) => p.place === 'ceiling')!;
    const part = elevationParts(s.model, id, true).find((x) => x.surface === 'ceiling')!;
    expect(part.panel.key).toBe(ceiling.key);
    const scr = v.toScreen(mid(part));
    input.down(scr, 0, false, false);
    input.up();
    expect(s.selection.flat).toMatchObject({ place: 'ceiling', region: part.part.id });
    s.elevationEdit.brush = 'cov-paint-white';
    input.down(scr, 0, false, false);
    input.up();
    const div = s.model.rooms[room.id]!.coverings!.divisions!['ceiling']!;
    expect(div.parts.find((p) => p.id === part.part.id)?.typeId).toBe('cov-paint-white');
  });
});
