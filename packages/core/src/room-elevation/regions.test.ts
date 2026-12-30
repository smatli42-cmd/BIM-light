import { describe, expect, it } from 'vitest';
import { coveringOriginPoints } from '../queries/covering-origin-points.ts';
import { tileArea } from '../division/cells.ts';
import { fixture } from '../testing/fixture.ts';
import { drawRoomElevation } from './draw.ts';
import { elevationOrigins, originUnder, pickOrigin } from './origins.ts';
import { panelBoundaries, panelParts } from './panel-parts.ts';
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

type Box = { u0: number; v0: number; u1: number; v1: number };
const corners = (b: Box) => [
  { x: b.u0, y: b.v0 },
  { x: b.u1, y: b.v0 },
  { x: b.u1, y: b.v1 },
  { x: b.u0, y: b.v1 },
];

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

  it('fronta DP-1: spára blíž ke kurzoru nepřebije hranu otvoru v dosahu; mimo hrany spára dál chytá', () => {
    const { room, panelA } = setup();
    const p = panelA();
    const o = p.openings[0]!;
    const joints = [o.u0 - 5, o.u0 - 200].map((x) => ({ a: { x, y: 0 }, b: { x, y: 2000 } }));
    const t = p.tilings[0]!;
    const all = { ...t, polygons: [{ outer: corners(p.box), holes: [] }], layout: { ...t.layout, joints } };
    const dense = { ...p, tilings: [all] } as typeof p;
    const at = (u: number) => snapOnPanel(room(), dense, { x: p.dx + u, y: p.dy + 700 }, 10).u?.label;
    expect(at(o.u0 - 3)).toBe('hrana otvoru');
    expect(at(o.u0 - 198)).toBe('spára');
  });

  it('fronta DP-2: téměř svislá šikmá čára složená z více kusů zůstane šikmá', () => {
    const { f, id, room, panelA } = setup();
    const p = panelA();
    // Díl do výšky 1200, v něm čára s odklonem 1 mm na 2,6 m a vlevo od ní příčné dělení: dva kusy pod 0,5 mm.
    f.run('covering.divide', divideParams(room().id, p, 'h', { x: 600, y: 1200 }));
    const low = panelParts(room(), wallPanelAt(f.model, id, { x: 10, y: 1000 })!);
    const part = low.find((x) => x.box.v0 <= 600 && x.box.v1 >= 600)!.part.id;
    f.run('covering.divide', {
      ...{ roomId: room().id, surface: `${p.wallId}:${p.side}`, part, dir: 'free' },
      ...{ a: { u: 1500, v: 0 }, b: { u: 1501, v: 2600 } },
    });
    f.run('covering.divide', divideParams(room().id, p, 'h', { x: 600, y: 600 }));
    const panel = wallPanelAt(f.model, id, { x: 10, y: 1000 })!;
    const lines = panelBoundaries(room(), panel).filter(
      (b) => Math.abs(b.p.x - 1500) < 2 && b.p.y < b.q.y - 1,
    );
    // Celá čára v jednom kuse a šikmá; řez pod 0,5 mm vedle ní smí mít vlastní kousek, taky šikmý.
    expect(lines.map((b) => b.dir)).toEqual(lines.map(() => 'free'));
    expect(lines.some((b) => Math.abs(b.q.y - b.p.y - 1100) < 1)).toBe(true);
    // Oba díly vpravo od čáry zůstaly (dřív horní převzal i plochu spodního): 1 500 × 500 a 1 500 × 600.
    const areas = panelParts(room(), panel).map((x) => Math.round(x.rects.reduce((a, r) => a + tileArea(r), 0) / 1e4)); // prettier-ignore
    expect(areas).toEqual(expect.arrayContaining([75, 90]));
  });

  it('fronta R1207-13: „Posunout počátek“ bere část podle obrysu, ne podle obálky části ve tvaru L', () => {
    const { f, id } = setup();
    const base = elevationOrigins(f.model, id).find((o) => o.panel.mark === 'A' && o.key.includes(':'))!;
    const part = (key: string, pts: number[][]) => {
      const outer = pts.map(([x = 0, y = 0]) => ({ x, y }));
      const [xs, ys] = [outer.map((q) => q.x), outer.map((q) => q.y)];
      const box = { u0: Math.min(...xs), v0: Math.min(...ys), u1: Math.max(...xs), v1: Math.max(...ys) };
      return { ...base, key, bounds: box, polygons: [{ outer, holes: [] }] };
    };
    const small = part('malá', [
      [1000, 1000],
      [2000, 1000],
      [2000, 2000],
      [1000, 2000],
    ]);
    const ell = part('L', [
      [0, 0],
      [2000, 0],
      [2000, 900],
      [900, 900],
      [900, 2000],
      [0, 2000],
    ]);
    const at = (x: number, y: number) =>
      pickOrigin([small, ell], { x: base.panel.dx + x, y: base.panel.dy + y })?.key;
    expect([at(1500, 1500), at(500, 1500), at(1500, 500)]).toEqual(['malá', 'L', 'L']);
    // Mezi částmi (spára, okraj) platí obálka jako dosud.
    expect(at(950, 950)).toBe('L');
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
