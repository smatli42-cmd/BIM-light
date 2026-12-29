// Povrchy místnosti v podkroví (ukázka domu s podkrovím, fronta-nalezu-2 DP-2): malba, obklad a podhled končí
// pod šikminou; výkaz počítá totéž, co je vidět ve 3D.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, room } from '../testing/fixture.ts';
import { elevationPanels } from '../room-elevation/panels.ts';
import { panelLabel } from '../room-elevation/viewports.ts';
import { roomGeometry } from '../room/geometry.ts';
import { roomRoofFaces } from '../wall-roof/room-faces.ts';
import { surfacePoint } from './frame.ts';
import { insidePolygons } from './clip-line.ts';
import { roomSurfaces } from './surfaces.ts';
import type { CoveringSurface } from './surface-types.ts';

const H = 2600;

/** Podkroví 5 × 6 m, sedlová střecha 45° od výšky 1 000 (hřeben po x), všechny stěny ke střeše. */
function attic(attach = true) {
  const f = fixture();
  const walls = room(f, 5000, 6000);
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 45, refOffset: 1000 },
    rect: { a: vec(-300, -300), b: vec(5300, 6300) },
  });
  if (attach) f.run('wall.attachRoof', { wallIds: walls, roofId });
  const [roomId = ''] = f.run('room.create', {
    ...{ storeyId: f.storeyId, point: vec(2500, 3000), number: '2.01', name: 'Pokoj' },
    top: { kind: 'height', value: H },
  });
  const paint = 'cov-paint-white';
  f.run('covering.setZones', { roomId, zones: [{ typeId: paint, top: null }] });
  f.run('covering.assign', { roomId, place: 'ceiling', typeId: paint });
  return { f, walls, roofId, roomId, list: () => roomSurfaces(f.model, f.model.rooms[roomId]!) };
}

/** Výška spodního líce střechy nad bodem. */
const roofZ = (a: ReturnType<typeof attic>, x: number, y: number) =>
  Math.min(
    ...roomRoofFaces(a.f.model, a.f.storeyId, 'new')
      .filter((p) => insidePolygons({ x, y }, p.region))
      .map((p) => p.a * x + p.b * y + p.c),
  );

const points = (s: CoveringSurface) =>
  s.polygons.flatMap((p) => [p.outer, ...p.holes].flat().map((q) => surfacePoint(s.frame, q)));

describe('fronta-nalezu-2 / DP-2: povrchy pod šikminou', () => {
  it.each([true, false])(
    'žádná plocha nečouhá nad střechu ani nad podhled (stěny ke střeše: %s)',
    (attach) => {
      const a = attic(attach);
      const bad = a.list().flatMap((s) =>
        points(s)
          // Bod na hraně podlahy leží na líci; o výšce rozhoduje bod těsně uvnitř místnosti.
          .map((p) => ({
            ...p,
            top: roofZ(a, Math.min(4999, Math.max(1, p.x)), Math.min(5999, Math.max(1, p.y))),
          }))
          .filter((p) => p.z > Math.min(H, p.top) + 2)
          .map(
            (p) =>
              `${s.id}: ${Math.round(p.x)}, ${Math.round(p.y)}, ${Math.round(p.z)} > ${Math.round(p.top)}`,
          ),
      );
      expect(bad).toEqual([]);
    },
  );

  it('plocha štítu = lichoběžník pod šikminou a rovným podhledem', () => {
    const a = attic();
    const gableId = a.walls[1]; // stěna kolmo k okapu
    const gable = a.list().filter((s) => s.place === 'wall' && s.wallId === gableId);
    const low = roofZ(a, 1, 0.01);
    const run = H - low;
    const want = 5000 * H - run * run;
    expect(gable.reduce((s, x) => s + x.area, 0) / 1e6).toBeCloseTo(want / 1e6, 1);
  });

  it('kontrola výstupů 2026-12-29 (V-4): podlaha v podkroví je celá, i pod šikminou níž než 1,30 m', () => {
    const a = attic();
    const floor = () => a.list().filter((s) => s.place === 'floor').reduce((t, s) => t + s.area, 0) / 1e6; // prettier-ignore
    const g = roomGeometry(a.f.model, a.f.model.rooms[a.roomId]!);
    // Místnost 5 × 6 m má pod 1,30 m nezapočítaný pruh; dlažba nebo vinyl vede až ke zdi.
    expect(g.attic!.lowArea / 1e6).toBeGreaterThan(0.2);
    expect(g.area).toBeLessThan(g.floorArea);
    expect(floor()).toBeCloseTo(30, 6);
    // S dveřmi přibude jen pruh v otvoru do osy stěny (0,9 × půl tloušťky), ne celý nízký kus.
    a.f.run('opening.create', { wallId: a.walls[1], offset: 2500, width: 900, height: 2000, sill: 0 });
    expect(floor()).toBeGreaterThan(30);
    expect(floor()).toBeLessThan(30 + 0.9 * 0.3);
  });

  it('uživatel 2026-12-22 (DP-16): malba okapové zdi sahá k šikmině i s pozednicí u vnějšího líce', () => {
    const a = attic();
    const all = () => a.walls.map((id) => a.list().filter((s) => s.place === 'wall' && s.wallId === id).reduce((x, s) => x + s.area, 0)); // prettier-ignore
    const before = all();
    for (const y of [-230, 6230])
      a.f.run('beam.create', {
        ...{ storeyId: a.f.storeyId, role: 'wallplate', vAlign: 'top' },
        ...{ start: { x: 0, y, z: 1000 }, end: { x: 5000, y, z: 1000 } },
      });
    expect(Math.min(...before)).toBeGreaterThan(0);
    all().forEach((area, i) => expect(area, `stěna ${i}`).toBeCloseTo(before[i] ?? 0, 0));
  });

  it('podhled: rovná část + dvě šikminy ve skutečné ploše, půdorys dá dohromady celou místnost', () => {
    const a = attic();
    const flat = a.list().filter((s) => s.place === 'ceiling');
    const slopes = a.list().filter((s) => s.place === 'slope');
    expect(slopes).toHaveLength(2);
    expect(slopes.every((s) => s.typeId === 'cov-paint-white')).toBe(true);
    const plan = [...flat, ...slopes.map((s) => ({ area: s.area * Math.SQRT1_2 }))];
    expect(plan.reduce((s, x) => s + x.area, 0) / 1e6).toBeCloseTo(30, 2);
    for (const s of slopes) expect(s.frame.kind === 'plane' && s.frame.normal.z).toBeLessThan(0);
  });

  it('střešní okno se z podhledu na šikmině odečte', () => {
    const a = attic();
    const area = () => a.list().filter((s) => s.place === 'slope').reduce((x, s) => x + s.area, 0); // prettier-ignore
    const before = area();
    const place = { roofId: a.roofId, point: vec(2500, 1000), template: 'stresni-kyvne-78x118', sill: 1700 };
    a.f.run('roofWindow.place', place);
    expect((before - area()) / 1e6).toBeGreaterThan(0.6);
    expect((before - area()) / 1e6).toBeLessThan(1.3);
  });

  it('výkaz povrchů sečte stejné plochy, jaké kreslí 3D', () => {
    const a = attic();
    const sum = a.list().reduce((s, x) => s + x.area, 0) / 1e6;
    const r = a.f.editor.query('covering.room', { roomId: a.roomId });
    const totals = (r.ok ? r.data : {}) as { totals: Record<string, { area: number }[]> };
    const all = Object.values(totals.totals).flat();
    expect(all.reduce((s, x) => s + x.area, 0)).toBeCloseTo(sum, 1);
  });
});

describe('fronta R2812-1: stav střechy a místnosti pod ní', () => {
  const measures = (a: ReturnType<typeof attic>) => {
    const g = roomGeometry(a.f.model, a.f.model.rooms[a.roomId]!);
    const slopes = a.list().filter((s) => s.place === 'slope').length;
    return { attic: g.attic !== null, area: g.area / 1e6, volume: g.volume / 1e9, slopes };
  };

  it('bouraná střecha novou místnost nezmenší: rovný strop, celá plocha a objem', () => {
    const a = attic(false);
    expect(measures(a)).toMatchObject({ attic: true, slopes: 2 });
    a.f.run('roof.update', { roofIds: [a.roofId], status: 'demolished' });
    const m = measures(a);
    expect(m).toMatchObject({ attic: false, slopes: 0 });
    expect(m.area).toBeCloseTo(30, 2);
    expect(m.volume).toBeCloseTo(30 * (H / 1000), 2);
    const wall = a.list().filter((s) => s.place === 'wall').reduce((x, s) => x + s.area, 0) / 1e6; // prettier-ignore
    expect(wall).toBeCloseTo(22 * (H / 1000), 1);
  });

  it('bouranou místnost bouraná střecha omezuje dál, novou střechu stávající místnost nevidí', () => {
    const a = attic(false);
    const under = measures(a);
    a.f.run('roof.update', { roofIds: [a.roofId], status: 'demolished' });
    a.f.run('wall.setProperties', { wallIds: a.walls, status: 'existing' });
    a.f.run('room.update', { roomId: a.roomId, status: 'demolished' });
    expect(measures(a)).toEqual(under);
    a.f.run('room.update', { roomId: a.roomId, status: 'existing' });
    expect(measures(a)).toEqual(under);
    a.f.run('roof.update', { roofIds: [a.roofId], status: 'new' });
    expect(measures(a)).toMatchObject({ attic: false, slopes: 0 });
  });
});

describe('fronta-nalezu-2 / DP-2: nižší střecha a rozvinutý pohled', () => {
  it('střecha přístavku pod podlahou místnosti malbu stěny neřeže', () => {
    const f = fixture();
    room(f, 5000, 6000);
    const [upper = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    for (const [p, q] of [[vec(0, 0), vec(5000, 0)], [vec(5000, 0), vec(5000, 6000)], [vec(5000, 6000), vec(0, 6000)], [vec(0, 6000), vec(0, 0)]] as const) f.line(p, q, { storeyId: upper }); // prettier-ignore
    const [roomId = ''] = f.run('room.create', { storeyId: upper, point: vec(2500, 3000), number: '2', name: 'Pokoj' }); // prettier-ignore
    const area = () =>
      roomSurfaces(f.model, f.model.rooms[roomId]!)
        .filter((s) => s.place === 'wall')
        .reduce((s, x) => s + x.area, 0);
    const before = area();
    expect(before).toBeGreaterThan(0);
    // Pultová střecha přístavku zasahuje 1 m do půdorysu místnosti, celá pod její podlahou.
    f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'shed', slope: 10, refOffset: 1000 },
      rect: { a: vec(-300, -3000), b: vec(5300, 1000) },
    });
    expect(roomRoofFaces(f.model, upper, 'new').length).toBeGreaterThan(0);
    expect(area()).toBeCloseTo(before, 0);
  });

  it('výkres obkladu ukazuje šikminy podhledu jako vlastní panely ve skutečné ploše', () => {
    const a = attic();
    const rm = a.f.model.rooms[a.roomId]!;
    const panels = elevationPanels(a.f.model, rm, null, 50).filter((p) => p.place === 'ceiling');
    expect(panels.map(panelLabel)).toEqual(['Strop', 'Strop – šikmina 1', 'Strop – šikmina 2']);
    const shown = panels.flatMap((p) => p.surfaces).reduce((s, x) => s + x.area, 0);
    const listed = a.list().filter((s) => s.place === 'ceiling' || s.place === 'slope').reduce((s, x) => s + x.area, 0); // prettier-ignore
    expect(shown).toBeCloseTo(listed, 3);
  });
});

describe('fronta-nalezu-2 / DP-2: líc ze dvou stěn v jedné přímce', () => {
  it('každá stěna má svůj kus líce s vlastní výškou a otvory', () => {
    const f = fixture();
    const h = (value: number) => ({
      baseStoreyId: f.storeyId,
      baseOffset: 0,
      top: { kind: 'height', value },
    });
    const [a, b, c, d] = [vec(0, 0), vec(6000, 0), vec(6000, 4000), vec(0, 4000)];
    const low = f.line(a, vec(2000, 0), { height: h(1500) });
    const high = f.line(vec(2000, 0), b, { height: h(2600) });
    for (const [p, q] of [[b, c], [c, d], [d, a]] as const) f.line(p, q, { height: h(2600) }); // prettier-ignore
    const [roomId = ''] = f.run('room.create', {
      ...{ storeyId: f.storeyId, point: vec(3000, 2000), number: '1', name: 'Pokoj' },
      top: { kind: 'height', value: 2600 },
    });
    const faces = roomSurfaces(f.model, f.model.rooms[roomId]!).filter((s) => s.place === 'wall');
    const of = (id: string) => faces.filter((s) => s.wallId === id);
    expect([of(low).length, of(high).length]).toEqual([1, 1]);
    const height = (id: string) => (of(id)[0]?.area ?? 0) / (of(id)[0]?.faceLength ?? 1);
    expect(height(low)).toBeCloseTo(1500, 0);
    expect(height(high)).toBeCloseTo(2600, 0);
  });
});
