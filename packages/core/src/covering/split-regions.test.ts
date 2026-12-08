// Dělení ploch na líci při rozdělení stěny (krok C, nález kontroly 2026-12-07; dělení ploch RC 8): díl zůstane na místě.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { modelIntegrity } from '../queries/integrity.ts';
import { testBath } from '../room-elevation/test-room.ts';
import { fixture } from '../testing/fixture.ts';
import type { Wall } from '../wall/types.ts';
import type { SurfaceDivision } from '../division/types.ts';
import type { FaceRun } from './faces.ts';
import { divisionPiece } from './split-regions.ts';
import { roomSurfaces } from './surfaces.ts';

const TILES = 'cov-tiling-300x600';

function setup() {
  const f = fixture();
  const bath = testBath(f);
  const walls = () => roomSurfaces(f.model, f.model.rooms[bath.roomId]!).filter((s) => s.place === 'wall');
  const south = walls().find((s) => s.wallId !== bath.north && Math.abs((s.faceLength ?? 0) - 3000) < 1)!;
  const face = { roomId: bath.roomId, wallId: south.wallId!, side: south.side! };
  const wall = f.model.elements[face.wallId] as unknown as Wall;
  const mid = vec((wall.path.start.x + wall.path.end.x) / 2, (wall.path.start.y + wall.path.end.y) / 2);
  /** Plochy přes zóny: stěna, id, typ a výměra. */
  const regions = () =>
    walls()
      .filter((s) => s.region)
      .map((s) => {
        return { wallId: s.wallId, region: s.region, typeId: s.typeId, area: Math.round(s.area) };
      });
  return { f, face, mid, walls, regions, roomId: bath.roomId };
}

const total = (list: readonly { area: number }[]) => list.reduce((s, x) => s + x.area, 0);

describe('připomínky výkres obkladu 2026-12-07 / C (kontrola): rozdělení stěny s plochou na líci', () => {
  it('C14: plocha celá na jedné části přejde na ni se stejnou výměrou; počátek spárořezu jde s ní', () => {
    const { f, face, mid, regions, walls } = setup();
    f.run('covering.addRegion', { ...face, u0: 200, u1: 900, v0: 0, v1: 1500, typeId: TILES });
    f.run('covering.setOrigin', { ...face, place: 'wall', region: 'p1', offset: { x: 50, y: 0 } });
    const before = regions();
    const wallArea = total(walls());
    const [b = ''] = f.run('wall.split', { wallId: face.wallId, point: mid });
    const after = regions();
    expect(after).toHaveLength(1);
    expect(after[0]!.area).toBe(before[0]!.area);
    expect(total(walls())).toBeCloseTo(wallArea, -3);
    const host = after[0]!.wallId as string;
    const c = f.model.rooms[face.roomId]!.coverings!;
    expect(Object.keys(c.divisions ?? {})).toEqual([`${host}:${face.side}`]);
    expect(Object.keys(c.tileOrigins ?? {})).toEqual([`${host}:${face.side}#p1`]);
    expect([face.wallId, b]).toContain(host);
    expect(modelIntegrity.run(f.model, {})).toEqual(expect.objectContaining({ ok: true }));
  });

  it('C15: plocha přes místo řezu zůstane na místě se stejným id a výměrou (na části, které líc patří)', () => {
    const { f, face, mid, regions } = setup();
    f.run('covering.addRegion', { ...face, u0: 1000, u1: 2000, v0: 0, v1: 1500, typeId: TILES });
    const area = total(regions());
    const [b = ''] = f.run('wall.split', { wallId: face.wallId, point: mid });
    const after = regions();
    expect(after.length).toBeGreaterThan(0);
    for (const r of after) expect([face.wallId, b]).toContain(r.wallId);
    expect(after.every((r) => r.region === 'p1' && r.typeId === TILES)).toBe(true);
    expect(total(after)).toBeCloseTo(area, -3);
  });
});

describe('připomínky výkres obkladu 2026-12-07 / C (kontrola): dělení plochy na části líce', () => {
  /** Rovný úsek líce po ose x od `x0` do `x1` (u od x0). */
  const run = (x0: number, x1: number) =>
    ({
      length: x1 - x0,
      uOf: (p: { x: number }) => p.x - x0,
      at: (u: number) => ({ point: { x: x0 + u, y: 0 }, dir: { x: 1, y: 0 } }),
    }) as unknown as FaceRun;
  const R = run(0, 3000);
  // Plocha 1 000 od začátku až 1 000 od konce, na celou výšku (dělení ploch: dvě svislé čáry a díl mezi nimi).
  const div = {
    dividers: [
      { id: 'd1', dir: 'v', at: { from: 'start', d: 1000 }, ends: ['edge', 'edge'] },
      { id: 'd2', dir: 'v', at: { from: 'end', d: 1000 }, ends: ['edge', 'edge'] },
    ],
    parts: [{ id: 'p1', typeId: TILES, cells: ['d1+ d2-'] }],
  } as const satisfies SurfaceDivision;

  it('C16: díl přes řez je na obou částech; čára u řezu zmizí, ostatní drží navázání na svůj konec', () => {
    expect(divisionPiece(div, 0, R, run(0, 1500), 0)).toEqual({
      dividers: [div.dividers[0]],
      parts: [{ ...div.parts[0], cells: ['d1+'] }],
    });
    expect(divisionPiece(div, 0, R, run(1500, 3000), 0)).toEqual({
      dividers: [div.dividers[1]],
      parts: [{ ...div.parts[0], cells: ['d2-'] }],
    });
  });

  it('C17: díl mimo část na ní nic nevytvoří; druhý úsek části dostane run', () => {
    expect(divisionPiece(div, 0, R, run(2100, 3000), 0)?.parts).toEqual([]);
    const second = divisionPiece(div, 0, R, run(1500, 3000), 1);
    expect(second?.parts[0]).toEqual(expect.objectContaining({ run: 1 }));
    expect(second?.dividers[0]).toEqual(expect.objectContaining({ run: 1 }));
  });
});

describe('připomínky výkres obkladu 2026-12-07 / 2 (kontrola): rozdělení stěny s posunem části', () => {
  it('C18: posun části čela přejde s čelem na novou část (s příponou části), posun části líce na obě části', () => {
    const f = fixture();
    const bath = testBath(f);
    // Výstupek stěny do koupelny: jeho čelo (end) ohraničuje místnost.
    const stub = f.line(vec(1500, 0), vec(1500, 900));
    const tiles = () => roomSurfaces(f.model, f.model.rooms[bath.roomId]!).filter((s) => s.wallId === stub);
    const sides = new Set(tiles().map((s) => s.side));
    expect(sides.has('end')).toBe(true);
    const face = (side: string) => ({ roomId: bath.roomId, place: 'wall', wallId: stub, side });
    f.run('covering.setOrigin', { ...face('end'), part: 'r0z1p0', offset: { x: 10, y: 0 } });
    const ref = [...sides].find((s) => s !== 'end' && s !== 'start')!;
    f.run('covering.setOrigin', { ...face(ref), part: 'r0z1p0', offset: { x: 20, y: 0 } });
    const [b = ''] = f.run('wall.split', { wallId: stub, point: vec(1500, 450) });
    const keys = Object.keys(f.model.rooms[bath.roomId]!.coverings?.tileOrigins ?? {}).sort();
    expect(keys).toEqual([`${b}:end/r0z1p0`, `${b}:${ref}/r0z1p0`, `${stub}:${ref}/r0z1p0`].sort());
  });
});
