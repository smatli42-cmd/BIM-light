// Připomínka uživatele 2026-12-07 / D: ve výkresu obkladu je vždy strop (i malba bez formátu dlaždic), aby šlo
// spočítat množství barvy; do obkladu a malby se počítají i niky se všemi stranami (boky, nadpraží, parapet,
// dno) – v rozpisce výkresu, výkazu i dotazu ploch, a dno niky je ve výkresu vidět.
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../covering/surfaces.ts';
import { roomElevationList } from '../queries/room-elevations.ts';
import { fixture } from '../testing/fixture.ts';
import { drawRoomElevation } from './draw.ts';
import { legendRows } from './legend-rows.ts';
import { elevationPanels } from './panels.ts';
import { testBath } from './test-room.ts';

const TILES = 'cov-tiling-300x600';
const PAINT = 'cov-paint-white';

/** Koupelna se stropem v malbě a nikou ve sprše (jižní stěna, ve výšce obkladu). */
function setup() {
  const f = fixture();
  const bath = testBath(f);
  f.run('covering.assign', { roomId: bath.roomId, place: 'ceiling', typeId: PAINT });
  const south = bath.walls.find((w) => w !== bath.north && w !== bath.west && f.wall(w).path.start.y < 100)!;
  const [niche] = f.run('opening.create', {
    wallId: south,
    offset: 1200,
    width: 600,
    height: 400,
    sill: 1000,
    kind: 'niche',
    depth: 100,
    side: f.model.rooms[bath.roomId] ? sideToRoom(f, south) : 'ref',
  });
  const [id = ''] = f.run('roomElevation.create', { roomId: bath.roomId });
  const room = () => f.model.rooms[bath.roomId]!;
  return { f, id, room, niche: niche!, south, ...bath };
}

/** Strana stěny, která leží v koupelně (líc s místností). */
function sideToRoom(f: ReturnType<typeof fixture>, wallId: string): 'ref' | 'opp' {
  const bath = Object.values(f.model.rooms)[0]!;
  const face = roomSurfaces(f.model, bath).find((s) => s.place === 'wall' && s.wallId === wallId);
  return face?.side === 'opp' ? 'opp' : 'ref';
}

const sumArea = (list: readonly { area: number }[]) => list.reduce((a, s) => a + s.area, 0);

describe('připomínka uživatele 2026-12-07 / D: strop a niky ve výkresu obkladu', () => {
  it('D1: strop v malbě (bez formátu) je ve výkresu celé místnosti a v rozpisce s plochou stropu', () => {
    const { f, id, room } = setup();
    const panels = elevationPanels(f.model, room(), null, 25);
    const ceiling = panels.find((p) => p.place === 'ceiling');
    expect(ceiling).toBeDefined();
    const all = roomSurfaces(f.model, room());
    const paint = all.filter((s) => s.typeId === PAINT);
    const row = legendRows(f.model, panels).find((r) => r.type.id === PAINT)!;
    // Malba stěn i stropu dohromady = množství barvy.
    expect(row.area).toBeCloseTo(sumArea(paint), -2);
    expect(paint.some((s) => s.place === 'ceiling')).toBe(true);
    const d = drawRoomElevation(f.model, id);
    expect(d.skipped).toEqual([]);
    expect(roomElevationList.run(f.model, {})).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          panels: expect.arrayContaining([expect.objectContaining({ place: 'ceiling' })]),
        }),
      ]),
    );
  });

  it('D2: nika má boky, nadpraží, parapet i dno v plochách; rozpiska výkresu je sčítá do obkladu', () => {
    const { f, room, niche } = setup();
    const all = roomSurfaces(f.model, room());
    const parts = all.filter((s) => s.openingId === niche).map((s) => s.jambPart);
    expect(new Set(parts)).toEqual(new Set(['left', 'right', 'head', 'sill', 'back']));
    const back = all.find((s) => s.openingId === niche && s.jambPart === 'back')!;
    expect(back.area).toBeCloseTo(600 * 400, -2);
    const panels = elevationPanels(f.model, room(), null, 25);
    for (const typeId of [TILES, PAINT]) {
      const row = legendRows(f.model, panels).find((r) => r.type.id === typeId)!;
      expect(row.area).toBeCloseTo(sumArea(all.filter((s) => s.typeId === typeId)), -2);
    }
  });

  it('D3: dno niky je ve výkresu vidět – výplň a spárořez v obrysu niky', () => {
    const { f, id, room, niche } = setup();
    const p = elevationPanels(f.model, room(), null, 25).find((x) =>
      x.openings.some((o) => o.opening.id === niche),
    )!;
    const o = p.openings.find((x) => x.opening.id === niche)!;
    const inside = (q: { x: number; y: number }) =>
      q.x > p.dx + o.u0 - 1 && q.x < p.dx + o.u1 + 1 && q.y > p.dy + o.v0 - 1 && q.y < p.dy + o.v1 + 1;
    const prims = drawRoomElevation(f.model, id).primitives;
    const fills = prims.filter(
      (x) => x.kind === 'fill' && x.source.role === 'zóna úpravy' && x.polygon.every(inside),
    );
    expect(fills.length).toBeGreaterThan(0);
    const joints = prims.filter(
      (x) => x.kind === 'line' && x.source.role === 'spárořez' && x.points.every(inside),
    );
    expect(joints.length).toBeGreaterThan(0);
  });

  it('D4: ostění okna i dveří (ne jen niky) se nekreslí, ale v rozpisce je jejich plocha', () => {
    const { f, room, niche } = setup();
    const panels = elevationPanels(f.model, room(), null, 25);
    const counted = panels.flatMap((p) => p.counted?.surfaces ?? []);
    const others = counted.filter((s) => s.openingId && s.openingId !== niche);
    // Okno na severu a dveře na západě testovací koupelny mají ostění.
    expect(new Set(others.map((s) => s.openingId)).size).toBe(2);
    expect(counted.some((s) => s.jambPart === 'back')).toBe(false);
    const all = roomSurfaces(f.model, room()).filter((s) => s.typeId);
    const legend = legendRows(f.model, panels).reduce((a, r) => a + r.area, 0);
    expect(legend).toBeCloseTo(sumArea(all), -2);
  });

  it('D5: strop bez přiřazené úpravy se kreslí jako obrys a v rozpisce nemá řádek', () => {
    const f = fixture();
    const bath = testBath(f);
    f.run('covering.assign', { roomId: bath.roomId, place: 'ceiling', typeId: null });
    const [id = ''] = f.run('roomElevation.create', { roomId: bath.roomId });
    const room = f.model.rooms[bath.roomId]!;
    const panels = elevationPanels(f.model, room, null, 25);
    expect(panels.some((p) => p.place === 'ceiling')).toBe(true);
    const ceilingTypes = roomSurfaces(f.model, room)
      .filter((s) => s.place === 'ceiling')
      .map((s) => s.typeId);
    expect(ceilingTypes.every((t) => !t)).toBe(true);
    expect(drawRoomElevation(f.model, id).skipped).toEqual([]);
  });
});
