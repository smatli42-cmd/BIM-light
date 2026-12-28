// Nález NJ-1: sloučení dvou stěn nechá povrchy místností na místě – přepisy zón, dělení ploch i počátky spárořezu.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { fixture } from '../testing/fixture.ts';
import type { CoveringSurface } from './surface-types.ts';
import { roomSurfaces } from './surfaces.ts';
import { roomTiling } from './tiles.ts';

const TILES = 'cov-tiling-300x600';
const PAINT = 'cov-paint-white';

/** Místnost 6 × 3 m, jižní strana ze dvou stěn: `a` 0 → 2500 a `b` 2500 → 6000 (`reverse` = proti směru). */
function scene(reverse: boolean) {
  const f = fixture();
  const a = f.line(vec(0, 0), vec(2500, 0));
  const conn = [{ end: reverse ? 'end' : 'start', wallId: a, at: 'ATEND' }];
  const b = reverse
    ? f.line(vec(6000, 0), vec(2500, 0), { side: 'right', connections: conn })
    : f.line(vec(2500, 0), vec(6000, 0), { connections: conn });
  f.line(vec(6000, 0), vec(6000, 3000));
  f.line(vec(6000, 3000), vec(0, 3000));
  f.line(vec(0, 3000), vec(0, 0));
  const [roomId = ''] = f.run('room.create', {
    storeyId: f.storeyId,
    point: vec(3000, 1500),
    name: 'Koupelna',
  });
  const room = () => f.model.rooms[roomId]!;
  const mine = () => [a, b].filter((id) => f.model.elements[id]);
  const south = () =>
    roomSurfaces(f.model, room()).filter((s) => s.place === 'wall' && mine().includes(s.wallId as string));
  const sideOf = (w: string) => south().find((s) => s.wallId === w)!.side!;
  const face = (w: string) => ({ roomId, wallId: w, side: sideOf(w) });
  const world = (s: CoveringSurface, u: number) =>
    'origin' in s.frame ? s.frame.origin.x + s.frame.u.x * u : NaN;
  /** Typ úpravy v bodech líce po 200 mm (x v půdorysu, výška nad podlahou). */
  const types = () => {
    const out: Record<string, string | null> = {};
    const all = south();
    for (let x = 455; x < 5600; x += 200)
      for (let v = 55; v < 2700; v += 200) {
        const s = all.find((q) =>
          q.polygons.some((p) =>
            pointInPolygon(
              vec(x, v),
              p.outer.map((c) => vec(world(q, c.x), c.y)),
            ),
          ),
        );
        out[`${x}/${v}`] = s ? s.typeId : 'nic';
      }
    return out;
  };
  /** Křížky spárořezu s vlastním počátkem ve světě. */
  const crosses = () =>
    roomTiling(f.model, room())
      .filter((t) => mine().includes(t.surface.wallId as string) && Math.hypot(t.offset.x, t.offset.y) > 0.01)
      .map((t) => [Math.round(world(t.surface, t.layout.origin.x)), Math.round(t.layout.origin.y)].join('/'))
      .sort();
  const merge = (keep: 'a' | 'b' = 'a') => {
    const ed = new Editor(f.model, { registry: createCoreRegistry(), newId: sequentialIds(3) });
    const end = keep === 'a' ? 'end' : reverse ? 'end' : 'start';
    const r = ed.execute('wall.deleteNode', { wallId: keep === 'a' ? a : b, end });
    if (!r.ok) throw new Error(r.error.message);
    f.run('wall.deleteNode', { wallId: keep === 'a' ? a : b, end });
    return r.notes ?? [];
  };
  return { f, a, b, roomId, room, face, types, crosses, merge, sideOf };
}

const zones = (typeId: string, top: number) => [
  { typeId, top },
  { typeId: PAINT, top: null },
];

const CASES = [
  [false, 'a'],
  [false, 'b'],
  [true, 'a'],
  [true, 'b'],
] as const;

describe('fronta NJ-1: povrchy místnosti po sloučení stěn', () => {
  it.each(CASES)(
    'fronta NJ-1: různé zóny obou stěn zůstanou na místě (proti směru %s, zbyde %s)',
    (rev, keep) => {
      const s = scene(rev);
      s.f.run('covering.setZones', { ...s.face(s.a), zones: zones(TILES, 2100) });
      s.f.run('covering.setZones', { ...s.face(s.b), zones: zones('cov-skirting-tiles', 1255) });
      const was = s.types();
      expect(new Set(Object.values(was)).size).toBe(3);
      expect(s.merge(keep)).toEqual([]);
      expect(s.types()).toEqual(was);
      expect(checkIntegrity(s.f.model)).toEqual([]);
    },
  );

  it.each(CASES)('fronta NJ-1: obklad jen na jedné stěně se nerozlije na druhou (%s, %s)', (rev, keep) => {
    for (const w of ['a', 'b'] as const) {
      const s = scene(rev);
      s.f.run('covering.setZones', { roomId: s.roomId, zones: zones(PAINT, 1500) });
      s.f.run('covering.setZones', { ...s.face(s[w]), zones: zones(TILES, 2100) });
      const was = s.types();
      expect(s.merge(keep)).toEqual([]);
      expect(s.types()).toEqual(was);
    }
  });

  it.each(CASES)('fronta NJ-1: díly, výjimky a počátky spárořezu obou stěn drží (%s, %s)', (rev, keep) => {
    const s = scene(rev);
    for (const [w, top, dx] of [
      [s.a, 2100, 40],
      [s.b, 1655, 70],
    ] as const) {
      const face = s.face(w);
      s.f.run('covering.setZones', { ...face, zones: zones(TILES, top) });
      s.f.run('covering.addRegion', { ...face, u0: 500, u1: 1100, v0: 700, v1: 1900, typeId: TILES });
      s.f.run('covering.addRegion', { ...face, u0: 1300, u1: 1700, v0: 300, v1: 1100, typeId: PAINT });
      s.f.run('covering.setOrigin', { ...face, place: 'wall', region: 'p1', offset: { x: dx, y: 25 } });
      s.f.run('covering.setOrigin', { ...face, place: 'wall', offset: { x: dx + 5, y: 15 } });
    }
    const [was, cross] = [s.types(), s.crosses()];
    expect(cross.length).toBeGreaterThanOrEqual(4);
    expect(s.merge(keep)).toEqual([]);
    expect(s.types()).toEqual(was);
    expect(s.crosses()).toEqual(cross);
    expect(checkIntegrity(s.f.model)).toEqual([]);
  });

  it('fronta NJ-1: stejné povrchy se slijí v jeden líc bez dílů', () => {
    const s = scene(false);
    for (const w of [s.a, s.b]) s.f.run('covering.setZones', { ...s.face(w), zones: zones(TILES, 2100) });
    s.merge();
    const c = s.room().coverings!;
    expect(c.divisions).toBeUndefined();
    expect(Object.keys(c.wallOverrides!)).toEqual([`${s.a}:${s.sideOf(s.a)}`]);
  });

  it('fronta NJ-1: ostění okna si nechá obklad své stěny; nejde-li to u obou, program to ohlásí', () => {
    const both = (inA: boolean) => {
      const s = scene(false);
      const window = { width: 800, height: 600, sill: 1200 };
      s.f.run('opening.create', { wallId: s.b, offset: 1500, ...window });
      if (inA) s.f.run('opening.create', { wallId: s.a, offset: 1000, ...window });
      s.f.run('covering.setZones', { ...s.face(s.a), zones: zones(PAINT, 2100) });
      s.f.run('covering.setZones', { ...s.face(s.b), zones: zones(TILES, 2100) });
      const was = s.types();
      const notes = s.merge();
      expect(s.types()).toEqual(was);
      return notes;
    };
    expect(both(false)).toEqual([]);
    expect(both(true)).toEqual([expect.stringMatching(/Koupelna.*výkres obkladu/)]);
  });

  it('fronta NJ-1: Zpět vrátí stěny i povrchy', () => {
    const s = scene(false);
    s.f.run('covering.setZones', { ...s.face(s.b), zones: zones(TILES, 2100) });
    const ed = new Editor(s.f.model, { registry: createCoreRegistry(), newId: sequentialIds(3) });
    expect(ed.execute('wall.deleteNode', { wallId: s.a, end: 'end' }).ok).toBe(true);
    expect(ed.model.rooms[s.roomId]).not.toEqual(s.room());
    ed.undo();
    expect(ed.model).toEqual(s.f.model);
  });
});
