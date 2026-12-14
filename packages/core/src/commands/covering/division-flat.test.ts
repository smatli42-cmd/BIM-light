// Dělení ploch D3 – podlaha a strop (návrh `docs/navrh-deleni-ploch.md` 3.3, akceptační list D3 v části 7):
// stejné příkazy jako u líce, plocha `floor` / `ceiling`. Místnost 4000 × 3000 (vnitřní líce), tvar L.
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../../covering/surfaces.ts';
import { vec } from '../../geometry/index.ts';
import { coveringDivision } from '../../queries/covering-division.ts';
import { modelIntegrity } from '../../queries/integrity.ts';
import { panelBoundaries } from '../../room-elevation/panel-parts.ts';
import { elevationPanels } from '../../room-elevation/panels.ts';
import { drawView } from '../../view/draw-view.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';

const FLOOR = 'cov-floor-tiles-600';
const SHOWER = 'cov-tiling-300x600';

/** Místnost s vnitřními líci z bodů obrysu (stěny Zdivo 300 na vnější straně). */
function room(f: Fixture, points: { x: number; y: number }[], seed: { x: number; y: number }) {
  const walls = f.run('wall.chain', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    points,
    closed: true,
    referenceLine: 'face',
    side: 'right',
  });
  const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(seed.x, seed.y) });
  f.run('covering.assign', { roomId, place: 'floor', typeId: FLOOR });
  return { walls, roomId };
}

function setup(points = RECT, seed = { x: 2000, y: 1500 }) {
  const f = fixture();
  const r = room(f, points, seed);
  const floors = () =>
    roomSurfaces(f.model, f.model.rooms[r.roomId]!)
      .filter((s) => s.place === 'floor')
      .map((s) => ({ region: s.region ?? null, typeId: s.typeId, m2: Math.round(s.area / 1e4) / 100 }));
  const ceilings = () =>
    roomSurfaces(f.model, f.model.rooms[r.roomId]!)
      .filter((s) => s.place === 'ceiling')
      .map((s) => ({ region: s.region ?? null, m2: Math.round(s.area / 1e4) / 100 }));
  const floor = { roomId: r.roomId, surface: 'floor' };
  return { f, ...r, floors, ceilings, floor };
}

const RECT = [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)];
const L = [vec(0, 0), vec(4000, 0), vec(4000, 1500), vec(2000, 1500), vec(2000, 3000), vec(0, 3000)];

describe('navrh-deleni-ploch D3 / podlaha a strop', () => {
  it('D3-1: svislá čára 1200 od levého okraje podlahy 4000 × 3000 = díly 3,6 a 8,4 m²', () => {
    const { f, floor, floors } = setup();
    const created = f.run('covering.divide', { ...floor, zone: 0, dir: 'v', d: 1200, from: 'start' });
    expect(created).toEqual(['d1', 'p1', 'p2']);
    const parts = floors().filter((s) => s.region);
    expect(parts.map((s) => s.m2).sort((a, b) => a - b)).toEqual([3.6, 8.4]);
    expect(modelIntegrity.run(f.model, {})).toEqual(expect.objectContaining({ ok: true }));
  });

  it('D3-2: díl sprchy jiným typem – výkaz podlahy má dva typy, součet = plocha podlahy', () => {
    const { f, floor, floors } = setup();
    const total = floors()[0]!.m2;
    f.run('covering.divide', { ...floor, zone: 0, dir: 'v', d: 1000, from: 'end' });
    f.run('covering.setPart', { ...floor, partId: 'p2', typeId: SHOWER });
    const list = floors().filter((s) => s.m2 > 0);
    expect(new Set(list.map((s) => s.typeId))).toEqual(new Set([FLOOR, SHOWER]));
    expect(list.reduce((a, s) => a + s.m2, 0)).toBeCloseTo(total, 2);
    const q = coveringDivision.run(f.model, floor) as { runs: { parts: { id: string; area: number }[] }[] };
    expect(q.runs[0]!.parts.find((p) => p.id === 'p2')!.area).toBeCloseTo(3, 2);
  });

  it('D3-3: místnost tvaru L – díly oříznuté obrysem (díl v zářezu L nemá plochu navíc)', () => {
    const { f, floor, floors } = setup(L, { x: 1000, y: 1000 });
    const total = floors()[0]!.m2;
    expect(total).toBeCloseTo(4 * 1.5 + 2 * 1.5, 2);
    f.run('covering.divide', { ...floor, zone: 0, dir: 'v', d: 2000, from: 'start' });
    const parts = floors().filter((s) => s.region);
    // Levý díl 2 × 3, pravý jen spodní pás 2 × 1,5 (zářez L je mimo místnost).
    expect(parts.map((s) => s.m2).sort((a, b) => a - b)).toEqual([3, 6]);
    expect(floors().reduce((a, s) => a + s.m2, 0)).toBeCloseTo(total, 2);
  });

  it('D3-4: strop stejně – pás podhledu 600 u severní stěny (strop zespodu: floor = severní okraj)', () => {
    const { f, roomId, ceilings } = setup();
    f.run('covering.divide', { roomId, surface: 'ceiling', zone: 0, dir: 'h', d: 600, from: 'floor' });
    expect(
      ceilings()
        .filter((s) => s.region)
        .map((s) => s.m2)
        .sort((a, b) => a - b),
    ).toEqual([2.4, 9.6]);
  });

  it('D3-5: hranice dílu podlahy v půdorysu i na panelu podlahy výkresu obkladu, díl má vlastní spárořez', () => {
    const { f, floor, roomId } = setup();
    f.run('covering.divide', { ...floor, zone: 0, dir: 'v', d: 1500, from: 'start' });
    f.run('covering.setPart', { ...floor, partId: 'p1', typeId: SHOWER });
    const plan = drawView(f.model, f.viewId).primitives.filter((p) => p.source?.role === 'díl podlahy');
    expect(plan.length).toBe(2);
    const room = f.model.rooms[roomId]!;
    const panel = elevationPanels(f.model, room, null, 50).find((p) => p.place === 'floor')!;
    expect(panelBoundaries(room, panel).filter((b) => b.id === 'd1')).toHaveLength(1);
    expect(panel.tilings.map((t) => t.surface.region ?? null).sort()).toEqual(['p1', 'p2']);
  });

  it('D3-6: pruh u vstupu 600 od pravého okraje obálky = díl 0,6 × 3', () => {
    const { f, floor, floors } = setup();
    f.run('covering.divide', { ...floor, zone: 0, dir: 'v', d: 600, from: 'end' });
    expect(
      floors()
        .filter((s) => s.region)
        .map((s) => s.m2)
        .sort((a, b) => a - b),
    ).toEqual([1.8, 10.2]);
  });

  it('D3-7: posun stěny místnosti – čára vázaná na protější okraj jde s ním, díly zůstanou', () => {
    const { f, floor, floors, walls } = setup();
    f.run('covering.divide', { ...floor, zone: 0, dir: 'v', d: 1000, from: 'end' });
    const east = walls.find((id) => {
      const p = (f.model.elements[id] as unknown as { path: { start: { x: number }; end: { x: number } } })
        .path;
      return p.start.x > 3900 && p.end.x > 3900;
    })!;
    f.run('wall.move', { wallIds: [east], vector: vec(500, 0) });
    expect(
      floors()
        .filter((s) => s.region)
        .map((s) => s.m2)
        .sort((a, b) => a - b),
    ).toEqual([3, 10.5]);
  });

  it('D3: plocha musí být líc, floor nebo ceiling', () => {
    const { f, roomId } = setup();
    expect(() => f.run('covering.divide', { roomId, surface: 'wall', zone: 0, dir: 'v', d: 1 })).toThrow(
      /floor nebo ceiling/,
    );
  });
});
