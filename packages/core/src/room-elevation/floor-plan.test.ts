// D3b – dělení podlahy a stropu myší (akceptační list D3b, `docs/navrh-deleni-ploch.md` 7): v půdorysu panel
// podlahy v souřadnicích půdorysu, ve výkresu obkladu díly podlahy a stropu vybíratelné; stejné funkce jako líc.
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../covering/surfaces.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { floorDividerAt, floorPartAt, floorPlanParts } from './floor-plan.ts';
import { floorPlanPanel, toDrawing } from './panels.ts';
import { viewPanels } from './viewports.ts';
import { panelBoundaries } from './panel-parts.ts';
import { editPanelAt, elevationDividerAt, elevationPartAt, snapOnPanel, wallPanelAt } from './regions.ts';
import { divideParams, divideTargetBox, moveDividerParams } from './region-params.ts';

const FLOOR = 'cov-floor-tiles-600';
const RECT = [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)];
const L = [vec(0, 0), vec(4000, 0), vec(4000, 1500), vec(2000, 1500), vec(2000, 3000), vec(0, 3000)];

function setup(points: Vec2[] = RECT, seed = vec(1000, 1000)) {
  const f: Fixture = fixture();
  f.run('wall.chain', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    points,
    closed: true,
    referenceLine: 'face',
    side: 'right',
  });
  const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: seed });
  f.run('covering.assign', { roomId, place: 'floor', typeId: FLOOR });
  const room = () => f.model.rooms[roomId]!;
  const panel = () => floorPlanPanel(f.model, room())!;
  const m2 = () =>
    roomSurfaces(f.model, room())
      .filter((s) => s.place === 'floor' && s.region)
      .map((s) => Math.round(s.area / 1e4) / 100)
      .sort((a, b) => a - b);
  return { f, roomId, room, panel, m2 };
}

describe('D3b / dělení podlahy myší v půdorysu', () => {
  it('D3b-1: panel podlahy v půdorysu = souřadnice půdorysu; klik x = 1200 svisle → díly 3,6 a 8,4 m²', () => {
    const { f, room, panel, m2 } = setup();
    const p = panel();
    expect(toDrawing(p, vec(1200, 700))).toEqual(vec(1200, 700));
    const params = divideParams(room().id, p, 'v', vec(1200, 700));
    expect(params).toMatchObject({ surface: 'floor', dir: 'v', at: { u: 1200, v: 700 } });
    expect(f.run('covering.divide', params)).toEqual(['d1', 'p1', 'p2']);
    expect(m2()).toEqual([3.6, 8.4]);
  });

  it('D3b-2: bez Shift čára jen přes díl pod kurzorem, Shift přes celou podlahu', () => {
    const { f, room, panel } = setup();
    f.run('covering.divide', divideParams(room().id, panel(), 'v', vec(2000, 700)));
    const box = divideTargetBox(room(), panel(), vec(1000, 700))!;
    expect([box.u0, box.u1]).toEqual([0, 2000]);
    const all = divideTargetBox(room(), panel(), vec(1000, 700), true)!;
    expect([all.u0, all.u1, all.v0, all.v1]).toEqual([0, 4000, 0, 3000]);
    f.run('covering.divide', divideParams(room().id, panel(), 'h', vec(1000, 1000)));
    expect(floorPlanParts(f.model, room())).toHaveLength(3);
  });

  it('D3b-3: přichycení na vnitřní roh L („roh místnosti“) a na spáru dlažby („spára“)', () => {
    const { room, panel } = setup(L);
    const corner = snapOnPanel(room(), panel(), vec(2006, 1495), 10);
    expect([corner.u?.label, corner.v?.label]).toEqual(['roh místnosti', 'roh místnosti']);
    expect(corner.point).toEqual(vec(2000, 1500));
    const h = panel().tilings[0]!.layout.joints.find((j) => Math.abs(j.a.y - j.b.y) < 0.5 && j.a.y > 200)!;
    const joint = snapOnPanel(room(), panel(), vec(1000, h.a.y + 6), 10);
    expect([joint.v?.label, joint.point.y]).toEqual(['spára', h.a.y]);
  });

  it('D3b-5: klik do dílu ho najde, klik u čáry najde čáru; tah čáry ji posune', () => {
    const { f, room, panel, m2 } = setup();
    f.run('covering.divide', divideParams(room().id, panel(), 'v', vec(1200, 700)));
    const right = floorPartAt(f.model, room(), vec(3000, 1500))!;
    expect(right).toMatchObject({ surface: 'floor', part: { id: 'p2' } });
    expect(right.wallId).toBeUndefined();
    const hit = floorDividerAt(f.model, room(), vec(1204, 1500), 10)!;
    expect(hit.boundary.id).toBe('d1');
    f.run('covering.moveDivider', moveDividerParams(f.model, hit, vec(1500, 1500)));
    expect(m2()).toEqual([4.5, 7.5]);
  });
});

describe('D3b / díly podlahy a stropu ve výkresu obkladu', () => {
  function elevation() {
    const x = setup();
    const [id = ''] = x.f.run('roomElevation.create', { roomId: x.roomId });
    return { ...x, id };
  }

  it('D3b-6: díl podlahy a stropu jde vybrat jen s přepínačem (flats); čára podlahy se najde', () => {
    const { f, id, room } = elevation();
    f.run('covering.divide', {
      roomId: room().id,
      surface: 'floor',
      zone: 0,
      dir: 'v',
      d: 1200,
      from: 'start',
    });
    f.run('covering.divide', {
      roomId: room().id,
      surface: 'ceiling',
      zone: 0,
      dir: 'h',
      d: 600,
      from: 'floor',
    });
    const floor = elevationPanelOf(f, id, 'floor');
    const ceiling = elevationPanelOf(f, id, 'ceiling');
    const inFloor = toDrawing(floor, vec(3000, 1500));
    expect(elevationPartAt(f.model, id, inFloor)).toBeNull();
    expect(elevationPartAt(f.model, id, inFloor, true)).toMatchObject({
      surface: 'floor',
      part: { id: 'p2' },
    });
    const inCeiling = toDrawing(ceiling, vec(2000, (ceiling.box.v0 + ceiling.box.v1) / 2));
    expect(elevationPartAt(f.model, id, inCeiling, true)?.surface).toBe('ceiling');
    const line = toDrawing(floor, vec(1203, 1500));
    expect(elevationDividerAt(f.model, id, line, 10)).toBeNull();
    expect(elevationDividerAt(f.model, id, line, 10, true)?.surface).toBe('floor');
    expect(wallPanelAt(f.model, id, inFloor)).toBeNull();
    expect(editPanelAt(f.model, id, inFloor, true)?.place).toBe('floor');
  });

  it('D3b-7: Dělit na zrcadleném stropu – čára leží tam, kam se kliklo', () => {
    const { f, id, room } = elevation();
    const ceiling = elevationPanelOf(f, id, 'ceiling');
    const click = toDrawing(ceiling, vec(1500, ceiling.box.v0 + 700));
    const panel = editPanelAt(f.model, id, click, true)!;
    const params = divideParams(room().id, panel, 'h', { x: click.x - panel.dx, y: -(click.y - panel.dy) });
    f.run('covering.divide', params);
    const after = elevationPanelOf(f, id, 'ceiling');
    const [b] = panelBoundaries(room(), after);
    expect(b?.pos).toBe(ceiling.box.v0 + 700);
  });
});

function elevationPanelOf(f: Fixture, id: string, place: 'floor' | 'ceiling') {
  const e = f.model.roomElevations[id]!;
  return viewPanels(f.model, f.model.rooms[e.roomId]!, e).find((p) => p.place === place)!;
}
