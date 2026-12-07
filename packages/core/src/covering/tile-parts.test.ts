// Rozhodnutí uživatele 2026-12-07 / 2: každá oddělená část plochy (otvorem, dělicí čarou zóny, plochou na
// stěně) má vlastní počátek spárořezu a vlastní křížek; spáry přes roh je dál navážou dohromady.
import { describe, expect, it } from 'vitest';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { elevationOrigins } from '../room-elevation/origins.ts';
import { testBath } from '../room-elevation/test-room.ts';
import { fixture } from '../testing/fixture.ts';
import { roomTiling } from './tiles.ts';

function setup() {
  const f = fixture();
  const bath = testBath(f);
  const room = () => f.model.rooms[bath.roomId]!;
  const tilings = () => roomTiling(f.model, room());
  /** Západní stěna s dveřmi od podlahy: sokl (zóna 0) je dveřmi rozdělený na dvě části. */
  const westT = () => tilings().filter((t) => t.surface.place === 'wall' && t.surface.wallId === bath.west);
  const sokl = () => westT().filter((t) => t.surface.zone === 0);
  const face = () => ({ roomId: bath.roomId, wallId: bath.west, side: westT()[0]!.surface.side! });
  return { f, room, tilings, westT, sokl, face, ...bath };
}

describe('rozhodnutí uživatele 2026-12-07 / 2: vlastní počátek každé části', () => {
  it('E1: dveře rozdělí sokl na dvě části s vlastním klíčem a zarovnáním; zóny líce mají klíče zvlášť', () => {
    const { sokl, westT } = setup();
    const parts = sokl();
    expect(parts.map((t) => t.part)).toEqual(['r0z0p0', 'r0z0p1']);
    expect(new Set(westT().map((t) => t.originKey)).size).toBe(westT().length);
    // Každá část má bod zarovnání ve své obálce (vlastní zarovnání, ne společné celé stěny).
    const [a, b] = parts;
    expect(a!.layout.anchor.x).not.toBeCloseTo(b!.layout.anchor.x);
  });

  it('E2: posun jedné části (part / at do části) nehne ostatními; posun celé stěny platí pro části bez vlastního', () => {
    const { f, sokl, westT, face } = setup();
    const [a, b] = sokl();
    const crossOf = (key: string) => westT().find((t) => t.originKey === key)!.layout.cross;
    const bBefore = crossOf(b!.originKey!);
    f.run('covering.setOrigin', { ...face(), place: 'wall', part: a!.part, offset: { x: 40, y: 0 } });
    expect(crossOf(b!.originKey!)).toEqual(bBefore);
    // at bez part: bod v části b → posun dostane b.
    const target = { x: b!.layout.cross.x + 50, y: 0 };
    f.run('covering.setOrigin', { ...face(), place: 'wall', at: target });
    expect(crossOf(b!.originKey!)).toEqual(target);
    expect(crossOf(a!.originKey!).x).toBeCloseTo(a!.layout.cross.x + 40);
    // Posun celé stěny: obklad (bez vlastního posunu) se posune, sokl s vlastními posuny ne.
    const tiles = () => westT().find((t) => t.surface.zone === 1)!.layout.cross;
    const t0 = tiles();
    f.run('covering.setOrigin', { ...face(), place: 'wall', offset: { x: 100, y: 0 } });
    expect(tiles().x).toBeCloseTo(t0.x + 100);
    expect(crossOf(b!.originKey!)).toEqual(target);
    expect(() =>
      f.run('covering.setOrigin', { ...face(), place: 'wall', part: 'x9', offset: { x: 1, y: 0 } }),
    ).toThrow(/x9/);
  });

  it('E3: výkres má křížek v každé části (sokl za dveřmi zvlášť)', () => {
    const { f, roomId, westT } = setup();
    const [id = ''] = f.run('roomElevation.create', { roomId });
    const origins = elevationOrigins(f.model, id).filter(
      (o) => o.panel.wallId === westT()[0]!.surface.wallId,
    );
    expect(origins.map((o) => o.key).sort()).toEqual(
      westT()
        .map((t) => t.originKey)
        .sort(),
    );
    expect(origins.every((o) => o.part && o.bounds)).toBe(true);
    const marks = drawRoomElevation(f.model, id).primitives.filter(
      (p) => p.source?.role === 'počátek spárořezu',
    );
    // Křížek = 3 čáry (dvě ramena a kroužek) na každou část všech stěn, podlahu a strop.
    expect(marks.length % 3).toBe(0);
    expect(marks.length / 3).toBe(elevationOrigins(f.model, id).length);
  });

  it('E4: se spárami přes roh se líc nedělí – stěna má klíč hlavní stěny a části se táhnou spolu', () => {
    const { f, roomId, westT } = setup();
    f.run('covering.setTileWrap', { roomId, wrap: true });
    const zones = westT().filter((t) => !t.surface.region);
    expect(zones.every((t) => t.part === undefined)).toBe(true);
    expect(zones.every((t) => !t.originKey?.includes('/'))).toBe(true);
  });

  it('E5: ostění dveří navazuje na část líce u své hrany; posun druhé části ho nezmění', () => {
    const { f, tilings, sokl, face } = setup();
    const jambs = () => tilings().filter((t) => t.surface.place === 'jamb' && t.surface.zone === 0);
    const left = () => jambs().find((t) => t.surface.jambPart === 'left')!;
    const [a, b] = sokl();
    const before = left().layout.origin;
    f.run('covering.setOrigin', { ...face(), place: 'wall', part: b!.part, offset: { x: 0, y: 40 } });
    expect(left().layout.origin).toEqual(before);
    f.run('covering.setOrigin', { ...face(), place: 'wall', part: a!.part, offset: { x: 0, y: 40 } });
    expect(left().layout.origin).not.toEqual(before);
  });
});
