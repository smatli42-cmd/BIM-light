import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { surfacePoint } from './frame.ts';
import { roomTiling, type SurfaceTiling } from './tiles.ts';
import { tileLookOf } from '../testing/tile-look.ts';

/** Místnost 4000 × 3000, obklad 300 × 300 bez spáry od rohu na celé stěny, okno v horní stěně. */
function bath(f: Fixture, bond?: string) {
  const [top] = f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(4000, 3000),
  });
  f.run('opening.create', { wallId: top, offset: 1000, width: 900, height: 1200, sill: 900 });
  const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
  const [typeId] = f.run('coveringType.create', {
    name: 'Obklad 300',
    kind: 'tiling',
    appearanceId: tileLookOf(f, { width: 300, height: 300, joint: 0, ...(bond && { bond }) }),
    align: 'corner',
  });
  f.run('covering.setZones', { roomId, zones: [{ typeId, top: null }] });
  return { roomId: roomId!, top: top! };
}

const tiling = (f: Fixture, roomId: string) => roomTiling(f.model, f.model.rooms[roomId]!);
const mod = (v: number, p: number) => Math.round(((v % p) + p) % p) % p;
const uJoints = (t: SurfaceTiling) =>
  t.layout.joints.filter((j) => Math.abs(j.a.x - j.b.x) < 1e-6).map((j) => j.a.x);
const vJoints = (t: SurfaceTiling) =>
  t.layout.joints.filter((j) => Math.abs(j.a.y - j.b.y) < 1e-6).map((j) => j.a.y);

/** Šířky krajních kusů první řady (u začátku a u konce líce). */
function ends(t: SurfaceTiling) {
  const row = t.layout.pieces.filter((p) => p.row === 0).sort((a, b) => a.col - b.col);
  return [Math.round(row[0]!.width), Math.round(row[row.length - 1]!.width)] as const;
}

describe('rozhodnuti-prvky-stavby / 9: ostění a spáry přes roh', () => {
  it('rozhodnuti-prvky-stavby / 9: ostění navazuje na stěnu – řady boků, sloupce nadpraží, celá hrana u rohu', () => {
    const f = fixture();
    const { roomId, top } = bath(f);
    f.run('covering.setOrigin', {
      roomId,
      place: 'wall',
      wallId: top,
      side: 'ref',
      offset: { x: 100, y: 50 },
    });
    const list = tiling(f, roomId);
    const jambs = list.filter((t) => t.surface.place === 'jamb' && t.surface.wallId === top);
    const left = jambs.find((t) => t.surface.jambPart === 'left')!;
    const head = jambs.find((t) => t.surface.jambPart === 'head')!;
    const sill = jambs.find((t) => t.surface.jambPart === 'sill')!;
    expect(vJoints(left).every((v) => mod(v - 50, 300) === 0)).toBe(true);
    expect(left.layout.pieces.every((p) => Math.round(p.width) === left.surface.jambAt!.depth)).toBe(true);
    const u0 = head.surface.jambAt!.u0;
    expect(uJoints(head).length).toBeGreaterThan(1);
    expect(uJoints(head).every((u) => mod(u + u0 - 100, 300) === 0)).toBe(true);
    expect(uJoints(sill).every((u) => mod(u + u0 - 100, 300) === 0)).toBe(true);
    expect(left.originKey).toBeNull();
  });

  it('rozhodnuti-prvky-stavby / 9: s vazbou na půl pokračují sloupce nadpraží z řady nad oknem', () => {
    const f = fixture();
    const { roomId, top } = bath(f, 'half');
    const head = tiling(f, roomId).find((t) => t.surface.wallId === top && t.surface.jambPart === 'head')!;
    // Nadpraží 2100 → řada 7 (lichá) je posunutá o 150.
    expect(uJoints(head).every((u) => mod(u + head.surface.jambAt!.u0 - 150, 300) === 0)).toBe(true);
    expect(head.tile.bond).toBe('stack');
  });

  it('rozhodnuti-prvky-stavby / 9: covering.setTileWrap – spáry pokračují přes roh od nejdelší stěny', () => {
    const f = fixture();
    const { roomId } = bath(f);
    const corners = () => {
      const walls = tiling(f, roomId).filter((t) => t.surface.place === 'wall');
      const at = (t: SurfaceTiling, u: number) => surfacePoint(t.surface.frame, { x: u, y: 0 });
      return walls.map((a) => {
        const end = at(a, a.surface.faceLength!);
        const b = walls.find((w) => Math.hypot(at(w, 0).x - end.x, at(w, 0).y - end.y) < 1)!;
        return ends(a)[1] + ends(b)[0];
      });
    };
    expect(corners().filter((s) => s === 300).length).toBeLessThan(2);
    f.run('covering.setTileWrap', { roomId, wrap: true });
    expect(f.model.rooms[roomId]!.coverings?.tileWrap).toBe(true);
    expect(corners().filter((s) => s === 300 || s === 600).length).toBeGreaterThanOrEqual(3);
    const walls = tiling(f, roomId).filter((t) => t.surface.place === 'wall');
    const keys = new Set(walls.map((w) => w.originKey));
    expect(keys.size).toBe(1);
    // Posun počátku libovolné stěny posune celý pás (klíč a posun hlavní stěny).
    const key = [...keys][0]!;
    const [wallId, side] = key.split(':');
    f.run('covering.setOrigin', { roomId, place: 'wall', wallId, side, offset: { x: 120, y: 0 } });
    expect(
      tiling(f, roomId)
        .filter((t) => t.surface.place === 'wall')
        .every((w) => w.offset.x === 120),
    ).toBe(true);
    f.run('covering.setTileWrap', { roomId, wrap: false });
    expect(f.model.rooms[roomId]!.coverings?.tileWrap).toBeUndefined();
  });
});
