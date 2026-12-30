// Revize neměnnosti 2026-12-29: ručně posazený spárořez jde se svou místností i při otočení a zrcadlení.
import { describe, expect, it } from 'vitest';
import { surfacePoint } from '../covering/frame.ts';
import { roomTiling } from '../covering/tiles.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { mirrorAcross, rotationAbout, type Similarity } from '../group/placement.ts';
import { mapPt } from './similar.ts';

const TILES = 'cov-tiles-600';

/** Místnost 4 × 3 m s dlažbou a obkladem, křížení spár posazené na dané místo. */
function tiled() {
  const f = fixture();
  const walls = room(f);
  const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
  const tile = Object.values(f.model.coveringTypes).filter((c) => c.kind === 'tiling');
  const typeId = (tile.find((c) => c.id === TILES) ?? tile[0])!.id;
  f.run('covering.assign', { roomId, place: 'floor', typeId });
  f.run('covering.setZones', { roomId, zones: [{ typeId, top: null }] });
  f.run('covering.setOrigin', { roomId, place: 'floor', offset: { x: 70, y: 45 } });
  const face = roomTiling(f.model, f.model.rooms[roomId]!).find((x) => x.surface.wallId === walls[0]);
  f.run('covering.setOrigin', {
    roomId,
    place: 'wall',
    wallId: walls[0],
    side: face!.surface.side,
    offset: { x: 85, y: 30 },
  });
  return { f, sel: { wallIds: walls, roomIds: [roomId] } };
}

/** Kusy ručně posazených ploch: těžiště kusu v prostoru a jeho plocha. */
function pieces(m: Model, t?: Similarity): string[] {
  return Object.values(m.rooms).flatMap((r) =>
    roomTiling(m, r)
      .filter((x) => x.offset.x || x.offset.y)
      .flatMap((x) =>
        x.layout.pieces.flatMap((p) =>
          p.polygons.map((q) => {
            const n = q.outer.length;
            const c = q.outer.reduce((a, b) => vec(a.x + b.x / n, a.y + b.y / n), vec(0, 0));
            const w = surfacePoint(x.surface.frame, c);
            const at = t ? mapPt(t, w) : w;
            return [x.surface.place, ...[at.x, at.y, w.z].map((v) => Math.round(v / 2) + 0)].join(' ');
          }),
        ),
      ),
  );
}

const M = { a: vec(9001, 0), b: vec(9001, 1000) };
const C = vec(3, 7);
const WAYS: [string, object, Similarity][] = [
  ['zrcadlení', { mirror: M }, mirrorAcross(M.a, M.b)],
  ['otočení o 180°', { rotate: { center: C, angleDeg: 180 } }, rotationAbout(C, 180)],
];

describe('základ 14: počátek spárořezu jde s místností', () => {
  it.each(WAYS)('základ 14 / RD-103: %s nechá každý kus dlažby i obkladu na svém místě', (_n, params, t) => {
    const { f, sel } = tiled();
    const want = pieces(f.model, t).sort();
    expect(new Set(want.map((x) => x.split(' ')[0]))).toEqual(new Set(['floor', 'wall']));
    f.run('selection.transform', { ...sel, ...params });
    expect(pieces(f.model).sort()).toEqual(want);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('základ 14 / RD-103: otočení o obecný úhel nechá obklad stěn na svém místě, dlažba drží osy půdorysu', () => {
    const { f, sel } = tiled();
    const wall = (x: string) => x.startsWith('wall');
    const want = pieces(f.model, rotationAbout(C, 37)).filter(wall).sort();
    expect(want.length).toBeGreaterThan(10);
    f.run('selection.transform', { ...sel, rotate: { center: C, angleDeg: 37 } });
    expect(pieces(f.model).filter(wall).sort()).toEqual(want);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});
