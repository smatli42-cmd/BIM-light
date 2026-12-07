// Rozhodnutí uživatele 2026-12-07 / 1: křížek počátku spárořezu leží přesně na křížení spár a přichytí se
// ke stěnám, otvorům i dělicím čarám (hrany zón a ploch na stěně).
import { describe, expect, it } from 'vitest';
import { moveOrigin, elevationOrigins } from '../room-elevation/origins.ts';
import { testBath } from '../room-elevation/test-room.ts';
import { fixture } from '../testing/fixture.ts';
import { rect, planePolygon } from './polygon.ts';
import { crossOffset, tileLayout } from './tiling.ts';
import type { TileFormat } from './types.ts';

const tile = (align: TileFormat['align'], rotation = 0): TileFormat => ({
  width: 300,
  height: 600,
  joint: 3,
  jointColor: '#888',
  align,
  rotation,
});

/** Leží bod na některé ose spáry (úsečce) rozvržení? */
const onJoint = (
  joints: readonly { a: { x: number; y: number }; b: { x: number; y: number } }[],
  p: { x: number; y: number },
) =>
  joints.filter((s) => {
    const dx = s.b.x - s.a.x;
    const dy = s.b.y - s.a.y;
    const l = Math.hypot(dx, dy);
    const cross = Math.abs(dx * (p.y - s.a.y) - dy * (p.x - s.a.x)) / l;
    const t = ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / (l * l);
    return cross < 1e-6 && t > -1e-6 && t < 1 + 1e-6;
  }).length;

describe('rozhodnutí uživatele 2026-12-07 / 1: křížek na křížení spár', () => {
  it('D1: odstup křížení od počátku – od rohu −spára/2, na osu 0, na střed −(dlaždice + spára)/2', () => {
    expect(crossOffset(tile('corner'))).toEqual({ x: -1.5, y: -1.5 });
    expect(crossOffset(tile('axis'))).toEqual({ x: 0, y: 0 });
    expect(crossOffset(tile('center'))).toEqual({ x: -151.5, y: -301.5 });
  });

  it('D2: křížek leží na svislé i vodorovné spáře (i u natočené mřížky a s posunem)', () => {
    const polys = planePolygon(rect(0, 0, 3000, 2400));
    for (const t of [tile('corner'), tile('center'), tile('axis'), tile('center', 30)]) {
      const l = tileLayout(polys, t, { x: 77, y: 41 });
      expect(onJoint(l.joints, l.cross)).toBeGreaterThanOrEqual(2);
    }
  });

  it('D3: tažení křížku se přichytí k rohu stěny, hraně otvoru i k dělicí čáře (hrana plochy na stěně)', () => {
    const f = fixture();
    const bath = testBath(f);
    const [id = ''] = f.run('roomElevation.create', { roomId: bath.roomId });
    const room = () => f.model.rooms[bath.roomId]!;
    const wallA = () =>
      elevationOrigins(f.model, id).find((o) => o.panel.mark === 'A' && o.key.includes(':'))!;
    const a = wallA();
    const [wallId, side] = a.panel.key.split('/')[0]!.split(':');
    f.run('covering.addRegion', { roomId: bath.roomId, wallId, side, u0: 0, u1: 600, v0: 0, v1: 900 });
    const o = wallA();
    const p = o.panel;
    const near = (u: number, v: number) => ({ x: p.dx + u, y: p.dy + v });
    const corner = moveOrigin(room(), o, near(p.box.u1 - 8, 400), 20);
    expect(corner.snapped.u?.label).toBe('roh stěny');
    const opening = p.openings[0]!;
    const jamb = moveOrigin(room(), o, near(opening.u0 + 6, 400), 20);
    expect(jamb.snapped.u?.label).toBe('hrana otvoru');
    const edge = moveOrigin(room(), o, near(605, 905), 20);
    expect(edge.snapped.u?.label).toBe('hrana plochy');
    expect(edge.snapped.v?.label).toBe('hrana plochy');
    // Uložený posun dá křížení spár přesně do přichyceného bodu.
    f.run('covering.setOrigin', corner.params);
    expect(wallA().cross.x).toBeCloseTo(p.box.u1);
  });
});
