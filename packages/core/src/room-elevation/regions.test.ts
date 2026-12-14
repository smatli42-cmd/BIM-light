import { describe, expect, it } from 'vitest';
import { coveringOriginPoints } from '../queries/covering-origin-points.ts';
import { fixture } from '../testing/fixture.ts';
import { drawRoomElevation } from './draw.ts';
import { elevationOrigins, originUnder } from './origins.ts';
import { panelParts } from './panel-parts.ts';
import { elevationDividerAt, elevationPartAt, snapOnPanel, wallPanelAt } from './regions.ts';
import { divideParams, moveDividerParams, rectRegionParams } from './region-params.ts';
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

describe('připomínky výkres obkladu 2026-12-07 / C: plochy a dělení ve výkresu obkladu', () => {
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
    const [r] = panelParts(room(), wallPanelAt(f.model, id, { x: 10, y: 1000 })!);
    expect(r!.box).toEqual({ u0: Math.round(o.u0), u1: Math.round(o.u1), v0: 100, v1: 2100 });
  });

  it('C8 (navrh-deleni-ploch / nástroj Dělit): svislá čára u konce stěny rozdělí kliknutou zónu, ne celou výšku', () => {
    const { f, id, room, panelA } = setup();
    const p = panelA();
    const params = divideParams(room().id, p, 'v', { x: p.box.u1 - 900, y: 1000 });
    const created = f.run('covering.divide', params);
    expect(created).toHaveLength(3);
    const parts = panelParts(room(), wallPanelAt(f.model, id, { x: 10, y: 1000 })!);
    expect(parts.map((x) => [x.box.v0, x.box.v1])).toEqual([
      [100, 2100],
      [100, 2100],
    ]);
    const d = room().coverings?.divisions?.[params.surface]?.dividers[0];
    expect(d).toMatchObject({ dir: 'v', at: { from: 'end', d: 900 }, ends: ['zone:0', 'zone:1'] });
    expect(elevationPartAt(f.model, id, { x: p.dx + p.box.u1 - 100, y: 1000 })?.part.id).toBe(created[2]);
  });

  it('C9 (navrh-deleni-ploch / tažení čáry): čára pod kurzorem se táhne (moveDivider), díly jdou s ní; Zpět vrátí', () => {
    const { f, id, room, panelA } = setup();
    const p = panelA();
    f.run('covering.divide', divideParams(room().id, p, 'v', { x: 800, y: 1000 }));
    const hit = elevationDividerAt(f.model, id, { x: p.dx + 802, y: 1000 }, 5)!;
    expect(hit.boundary.pos).toBe(800);
    expect(elevationDividerAt(f.model, id, { x: p.dx + 900, y: 1000 }, 5)).toBeNull();
    f.run('covering.moveDivider', moveDividerParams(f.model, hit, { x: 1000, y: 600 }));
    const box = () => panelParts(room(), wallPanelAt(f.model, id, { x: 10, y: 1000 })!)[0]!.box;
    expect(box().u1).toBe(1000);
    f.editor.undo();
    expect(box().u1).toBe(800);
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
