// Předstěna ve výkresu koupelny (docs/navrh-zarizovaci-predmety.md kap. 5, 8 a 9, Z4; akceptační list Z4, bod 6): se
// stěnou za ní jeden pohled, jeden řetěz os a výšky po horní hranu předstěny.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { measureDimension } from '../dimension/measure.ts';
import { mockupBath } from '../fixture/test-bath.ts';
import {
  drawRoomElevation,
  elevationOrigins,
  elevationZoneAt,
  roomElevationViewports,
  viewPanels,
  wallPanelAt,
} from '../room-elevation/index.ts';
import { computeSchedule } from '../schedule/index.ts';
import { panelFixtures } from '../room-elevation/fixtures.ts';

const T = 'navrh-zarizovaci-predmety 5';

function bath(o: object = {}) {
  const c = mockupBath();
  c.ai.call('covering.setZones', {
    roomId: c.roomId,
    zones: [
      { typeId: 'cov-tiling-300x600', top: 2100 },
      { typeId: 'cov-paint-white', top: null },
    ],
  });
  const front = must(
    c.ai.call<string[]>('wallFront.create', { wallId: c.top, from: 900, to: 2400, ...o })[0],
  );
  const id = must(c.ai.call<string[]>('roomElevation.create', { roomId: c.roomId, fixtures: 'outlets' })[0]);
  const m = c.ai.model();
  const [e, room] = [must(m.roomElevations[id]), must(m.rooms[c.roomId])];
  return { ...c, front, id, m, e, room, panels: viewPanels(m, room, e) };
}
const texts = (c: ReturnType<typeof bath>) =>
  drawRoomElevation(c.m, c.id).primitives.flatMap((p) => (p.kind === 'text' ? [p.text] : []));

describe(`${T}: předstěna ve výkresu`, () => {
  it(`${T}: se stěnou za ní je jeden pohled 3 000, písmena A až D zůstanou čtyři`, () => {
    const c = bath();
    expect(c.panels.filter((p) => p.mark).map((p) => p.mark)).toEqual(['A', 'B', 'C', 'D']);
    const wall = must(c.panels.find((p) => p.wallId === c.top));
    const front = must(c.panels.find((p) => p.wallId === c.front));
    expect(front).toMatchObject({ mark: '', front: wall.key });
    expect([front.dx - wall.dx, front.box.u1, front.box.v1].map(Math.round)).toEqual([900, 1500, 1200]);
    const labels = roomElevationViewports(c.m, c.id).map((v) => v.label);
    expect(labels.filter((l) => l.startsWith('Pohled'))).toEqual([
      'Pohled A',
      'Pohled B',
      'Pohled C',
      'Pohled D',
    ]);
    expect(drawRoomElevation(c.m, c.id).skipped).toEqual([]);
  });

  it(`${T}: nad předstěnou 1 200 je druhá čára poličky, předstěna ke stropu ji nemá`, () => {
    const shelf = (c: ReturnType<typeof bath>) =>
      drawRoomElevation(c.m, c.id).primitives.flatMap((p) =>
        p.kind === 'line' && p.source?.role === 'polička předstěny' ? [p.points] : [],
      );
    const c = bath();
    const wall = must(c.panels.find((p) => p.wallId === c.top));
    const line = must(shelf(c)[0]);
    expect(line.map((q) => [q.x - wall.dx, q.y].map(Math.round))).toEqual([
      [900, 1225],
      [2400, 1225],
    ]);
    expect(shelf(bath({ height: null }))).toEqual([]);
  });

  it(`${T}: osy WC a umyvadla jsou v řetězu stěny a výšky končí na 1 200`, () => {
    const c = bath();
    const wall = must(c.panels.find((p) => p.wallId === c.top));
    const fs = must(panelFixtures(c.m, c.room, c.e, wall) ?? undefined);
    expect(fs.marks.map(Math.round)).toEqual([900, 1350, 1950, 2400]);
    const chains = Object.fromEntries(fs.chains.map((x) => [x.label, x.heights.map(Math.round)]));
    expect(chains['WC']?.at(-1)).toBe(1200);
    expect(chains['umyvadlo']?.at(-1) ?? chains['Umyvadlo']?.at(-1)).toBe(1200);
    // Řetěz v půdorysu má i kraj předstěny, jako v maketě: 900, 450, 600, 450, 600.
    c.ai.call('fixture.dimension', { roomId: c.roomId });
    const m = c.ai.model();
    const values = Object.values(m.dimensions).flatMap((d) =>
      d.kind === 'linear' && d.refs.some((r) => !('outline' in r) && r.wallId === c.front)
        ? [Math.round(measureDimension(m, d))]
        : [],
    );
    expect(values.sort()).toEqual([450, 600]);
    expect(texts(c)).toEqual(expect.arrayContaining(['900', '450', '600']));
  });

  it(`${T}: klik na předstěnu vybere její líc, vedle ní a nad ní stěnu`, () => {
    const c = bath();
    const wall = must(c.panels.find((p) => p.wallId === c.top));
    const at = (u: number, v: number) => ({ x: wall.dx + u, y: v });
    const hit = (u: number, v: number) => wallPanelAt(c.m, c.id, at(u, v))?.wallId;
    expect([hit(1500, 600), hit(1500, 1500), hit(400, 600)]).toEqual([c.front, c.top, c.top]);
    expect(elevationZoneAt(c.m, c.id, at(1500, 600), 5)?.zone.wallId).toBe(c.front);
  });

  it(`${T}: posunutý a skrytý pohled bere předstěnu s sebou`, () => {
    const c = bath();
    const wall = must(c.panels.find((p) => p.wallId === c.top));
    c.ai.call('roomElevation.moveViewport', { roomElevationId: c.id, key: wall.key, by: { x: 0, y: 500 } });
    const now = () => {
      const m = c.ai.model();
      return viewPanels(m, c.room, must(m.roomElevations[c.id]));
    };
    expect(now().find((p) => p.wallId === c.front)?.dy).toBe(500);
    c.ai.call('roomElevation.update', { roomElevationId: c.id, hidden: [wall.key] });
    expect(now().some((p) => p.wallId === c.front || p.wallId === c.top)).toBe(false);
  });

  it(`${T}: výkres jedné stěny ukáže i předstěnu, ať se založí ze stěny nebo z předstěny`, () => {
    const c = bath();
    const side = must(c.panels.find((p) => p.wallId === c.top)?.side);
    for (const [wallId, s] of [
      [c.top, side],
      [c.front, 'ref'],
    ]) {
      const id = must(c.ai.call<string[]>('roomElevation.create', { roomId: c.roomId, wallId, side: s })[0]);
      const m = c.ai.model();
      const ps = viewPanels(m, c.room, must(m.roomElevations[id]));
      expect(new Set(ps.map((p) => p.wallId))).toEqual(new Set([c.top, c.front]));
      expect(ps.find((p) => !p.front)?.dx).toBe(0);
    }
  });

  it(`${T}: dotaz na zóny a křížky jednoho líce vypíše jen ten líc`, () => {
    const c = bath();
    const front = { roomId: c.roomId, wallId: c.front, side: 'ref' };
    const wall = { ...front, wallId: c.top, side: must(c.panels.find((p) => p.wallId === c.top)?.side) };
    const height = (p: object) => c.ai.call<{ height: number }>('covering.faceZones', p).height;
    expect([height(front), height(wall)]).toEqual([
      1200,
      must(c.panels.find((p) => p.wallId === c.top)).box.v1,
    ]);
    // Líc předstěny a stěna za ní mají jeden počátek spár, křížek je proto týž.
    const keys = (p: object) =>
      c.ai.call<{ key: string }[]>('covering.originPoints', { ...p, place: 'wall' }).map((x) => x.key);
    expect(keys(wall).length).toBeGreaterThan(0);
    expect(keys(front)).toHaveLength(1);
    expect(keys(wall)).toContain(keys(front)[0]);
  });

  it(`${T}: navázané spáry mají v pohledu jeden křížek`, () => {
    const c = bath();
    const mine = elevationOrigins(c.m, c.id).filter((o) => [c.top, c.front].includes(o.panel.wallId ?? ''));
    expect(mine.length).toBeGreaterThan(0);
    expect(new Set(mine.map((o) => o.key)).size).toBe(mine.length);
  });

  it(`${T}: rozpiska výkresu počítá předstěnu, boky i poličku stejně jako výkaz`, () => {
    const c = bath();
    const [row] = c.ai
      .call<{ id: string; legend: { typeId: string; areaM2: number }[] }[]>('roomElevation.list')
      .filter((x) => x.id === c.id)
      .map((x) => must(x.legend.find((l) => l.typeId === 'cov-tiling-300x600')));
    const plain = 2 * (3 + 2) * 2.1;
    expect(must(row).areaM2).toBeCloseTo(plain + 1.5 * 0.2 + 2 * 0.2 * 1.2, 1);
    const def = must(c.m.schedules['schedule-coverings']);
    const table = computeSchedule(c.m, { ...def, groupBy: ['type'], fields: ['type', 'area', 'jambArea'] });
    const tiled = must(table.rows.find((r) => String(r.cells['type']).startsWith('Obklad')));
    // Polička není ostění otvoru, výkaz ji počítá vždy.
    expect(Number(tiled.cells['area'])).toBeCloseTo(must(row).areaM2, 1);
    expect(tiled.cells['jambArea']).toBe(0);
  });
});
