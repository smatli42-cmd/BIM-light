import { describe, expect, it } from 'vitest';
import { coveringOriginPoints } from '../queries/covering-origin-points.ts';
import { fixture } from '../testing/fixture.ts';
import { drawRoomElevation } from './draw.ts';
import { elevationOrigins, originUnder } from './origins.ts';
import {
  dragRegionParams,
  elevationRegionAt,
  elevationRegions,
  rectRegionParams,
  snapOnPanel,
  splitRegionParams,
  wallPanelAt,
} from './regions.ts';
import { testBath } from './test-room.ts';

const TILES = 'cov-tiling-300x600';

/** Koupelna z test-room; výkres celé místnosti; panel A = stěna s oknem. */
function setup() {
  const f = fixture();
  const bath = testBath(f);
  const [id] = f.run('roomElevation.create', { roomId: bath.roomId });
  const room = () => f.model.rooms[bath.roomId]!;
  const panelA = () => wallPanelAt(f.model, id!, { x: 10, y: 1000 })!;
  return { f, id: id!, room, panelA, ...bath };
}

describe('připomínky výkres obkladu 2026-12-07 / C: plochy přes zóny ve výkresu obkladu', () => {
  it('C7: obdélník tažený ve výkresu se přichytí k hraně otvoru a hraně zóny a založí plochu', () => {
    const { f, id, room, panelA } = setup();
    const p = panelA();
    const o = p.openings[0]!;
    const a = snapOnPanel(room(), p, { x: p.dx + o.u0 + 4, y: 104 }, 10);
    const b = snapOnPanel(room(), p, { x: p.dx + o.u1 - 3, y: 2096 }, 10);
    expect([a.u?.label, a.v?.label, b.u?.label, b.v?.label]).toEqual([
      'hrana otvoru',
      'hrana zóny',
      'hrana otvoru',
      'hrana zóny',
    ]);
    const params = rectRegionParams(room().id, p, a.point, b.point);
    f.run('covering.addRegion', { ...params, typeId: TILES });
    const [r] = elevationRegions(f.model, id);
    expect(r!.span).toEqual({ u0: Math.round(o.u0), u1: Math.round(o.u1), v0: 100, v1: 2100 });
  });

  it('C8: svislé dělení u konce stěny = plocha ke konci na celou výšku (horní hrana = strop)', () => {
    const { f, id, room, panelA } = setup();
    const p = panelA();
    const params = splitRegionParams(room().id, p, p.box.u1 - 900);
    expect(params).toMatchObject({ u1: Math.round(p.box.u1), v0: 0, v1: null });
    f.run('covering.addRegion', params);
    const [r] = elevationRegions(f.model, id);
    expect(r!.span.v1).toBeCloseTo(p.box.v1);
    expect(r!.region.u0.from).toBe('end');
  });

  it('C9: hrana plochy pod kurzorem se táhne (updateRegion), vnitřek = výběr; Zpět vrátí', () => {
    const { f, id, room, panelA } = setup();
    const p = panelA();
    f.run('covering.addRegion', {
      ...rectRegionParams(room().id, p, { x: 200, y: 0 }, { x: 800, y: 1200 }),
      typeId: TILES,
    });
    const r = elevationRegions(f.model, id)[0]!;
    expect(elevationRegionAt(f.model, id, { x: r.x1 + 2, y: 600 }, 5)?.edge).toBe('u1');
    expect(elevationRegionAt(f.model, id, { x: r.x0 + 300, y: 600 }, 5)?.edge).toBeNull();
    expect(elevationRegionAt(f.model, id, { x: r.x1 + 300, y: 600 }, 5)).toBeNull();
    f.run('covering.updateRegion', dragRegionParams(r, 'u1', { x: 1000, y: 600 }));
    expect(elevationRegions(f.model, id)[0]!.span.u1).toBe(1000);
    f.run(
      'covering.updateRegion',
      dragRegionParams(elevationRegions(f.model, id)[0]!, 'v1', { x: 0, y: p.box.v1 }),
    );
    expect(f.model.rooms[room().id]!.coverings?.wallRegions?.[`${p.wallId}:${p.side}`]?.[0]?.v1).toBeNull();
    f.editor.undo();
    expect(elevationRegions(f.model, id)[0]!.span.v1).toBe(1200);
  });

  it('C10: výkres – obrys plochy, kóty jejích hran, vlastní křížek počátku; klik „Posunout počátek“ do plochy', () => {
    const { f, id, room, panelA } = setup();
    const p = panelA();
    f.run('covering.addRegion', {
      ...rectRegionParams(room().id, p, { x: 200, y: 300 }, { x: 800, y: 900 }),
      typeId: TILES,
    });
    const d = drawRoomElevation(f.model, id);
    expect(d.primitives.filter((x) => x.source?.role === 'hranice plochy').length).toBeGreaterThanOrEqual(4);
    const own = elevationOrigins(f.model, id).find((o) => o.region === 'p1')!;
    expect(own.key).toBe(`${p.wallId}:${p.side}#p1/p0`);
    expect(originUnder(f.model, id, { x: p.dx + 500, y: 600 })?.region).toBe('p1');
    expect(originUnder(f.model, id, { x: p.dx + 1500, y: 600 })?.region).toBeUndefined();
    const pts = coveringOriginPoints.run(f.model, {
      roomId: room().id,
      place: 'wall',
      wallId: p.wallId!,
      side: p.side!,
    }) as { region?: string; snaps: { u: { label: string }[] } }[];
    expect(pts.filter((x) => x.region).map((x) => x.region)).toEqual(['p1']);
    expect(pts.length).toBeGreaterThan(1);
    expect(pts[0]!.snaps.u.map((x) => x.label)).toContain('hrana plochy');
  });
});
