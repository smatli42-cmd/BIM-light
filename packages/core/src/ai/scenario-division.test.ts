// AI scénář dělení ploch (návrh `docs/navrh-deleni-ploch.md`, příklad uživatele): stěnu rozdělit 2 × 2,
// tři pole sloučit do tvaru L s obkladem, čtvrté pole mozaika – jen JSON voláními, stejné příkazy jako
// nástroj Dělit, info box a menu ve výkresu obkladu. Dotaz covering.division ukáže díly, sousedy a m².
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Part {
  id: string;
  typeId: string | null;
  box: { u0: number; u1: number; v0: number; v1: number };
  shape: string;
  area: number;
  neighbours: string[];
  originKey: string;
}
interface Line {
  id: string;
  pos: number;
  from: string;
  d: number;
}
interface Division {
  runs: { length: number; parts: Part[]; dividers: Line[] }[];
}

describe('AI scénář: dělení ploch', () => {
  it('navrh-deleni-ploch / příklad uživatele: 2 × 2, tři pole do L s obkladem, čtvrté mozaika', () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    c.ai.call('covering.setZones', { roomId, zones: [{ typeId: 'cov-paint-white', top: null }] });
    const [mosaic] = c.ai.call<string[]>('coveringType.create', {
      name: 'Mozaika 50',
      kind: 'tiling',
      appearanceId: c.ai.call<string[]>('appearance.create', {
        name: 'Dlaždice 50 × 50',
        color: '#d0d0d0',
        hatchId: 'hatch.dlazba-300',
        format: { width: 50, height: 50, joint: 2 },
      })[0],
      align: 'center',
    });
    c.ai.call('roomElevation.create', { roomId });
    const panels = must(
      c.ai.call<{ panels: { wallId?: string; side?: string }[] }[]>('roomElevation.list', { roomId })[0],
    ).panels;
    const wall = must(panels.find((p) => p.wallId));
    const surface = `${wall.wallId}:${wall.side}`;
    const division = () => must(c.ai.call<Division>('covering.division', { roomId, surface }).runs[0]);

    // 2 × 2 přes celou zónu stěny: čtyři díly, sousedé přes hranu.
    c.ai.call('covering.divideGrid', { roomId, surface, zone: 0, cols: 2, rows: 2 });
    const four = division().parts;
    expect(four.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    const corner = must(four.find((p) => p.id === 'p4'));
    const l = four.filter((p) => p.id !== 'p4').map((p) => p.id);
    // Tři pole do L s obkladem, čtvrté mozaika.
    c.ai.call('covering.mergeParts', { roomId, surface, parts: l, typeId: 'cov-tiling-300x600' });
    c.ai.call('covering.setPart', { roomId, surface, partId: 'p4', typeId: mosaic });
    const after = division().parts;
    expect(after.map((p) => [p.id, p.typeId, p.shape])).toEqual([
      ['p1', 'cov-tiling-300x600', 'polygon'],
      ['p4', mosaic, 'rect'],
    ]);
    const total = four.reduce((s, p) => s + p.area, 0);
    expect(must(after[0]).area).toBeCloseTo(total - corner.area, 2);
    expect(must(after[0]).neighbours).toEqual(['p4']);
    expect(must(after[0]).originKey).toBe(`${surface}#p1`);
  });

  it('navrh-ovladani-vykresu-obkladu / panel výběru: čáru přeměřit od konce líce, smazat', () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    c.ai.call('roomElevation.create', { roomId });
    const panels = must(
      c.ai.call<{ panels: { wallId?: string; side?: string }[] }[]>('roomElevation.list', { roomId })[0],
    ).panels;
    const wall = must(panels.find((p) => p.wallId));
    const surface = `${wall.wallId}:${wall.side}`;
    const run = () => must(c.ai.call<Division>('covering.division', { roomId, surface }).runs[0]);
    c.ai.call('covering.divide', { roomId, surface, dir: 'v', at: { u: 1000, v: 500 } });
    const line = must(run().dividers[0]);
    // Jen vazba: čára zůstane na místě, d se přepočte od konce líce.
    c.ai.call('covering.moveDivider', { roomId, surface, dividerId: line.id, from: 'end' });
    const moved = must(run().dividers[0]);
    expect([moved.from, moved.pos, moved.d]).toEqual(['end', line.pos, run().length - 1000]);
    c.ai.call('covering.removeDivider', { roomId, surface, dividerId: line.id });
    expect(run().dividers).toEqual([]);
  });

  it('navrh-deleni-ploch D2: podkroví – šikmá čára přes stěnu, nad ní jiná úprava, m² z dotazu', () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    c.ai.call('covering.setZones', { roomId, zones: [{ typeId: 'cov-paint-white', top: null }] });
    c.ai.call('roomElevation.create', { roomId });
    const panels = must(
      c.ai.call<{ panels: { wallId?: string; side?: string }[] }[]>('roomElevation.list', { roomId })[0],
    ).panels;
    const wall = must(panels.find((p) => p.wallId));
    const surface = `${wall.wallId}:${wall.side}`;
    const run = () =>
      must(
        c.ai.call<{ runs: { length: number; v1: number; parts: Part[]; dividers: { dir: string }[] }[] }>(
          'covering.division',
          { roomId, surface },
        ).runs[0],
      );
    const { length, v1 } = run();
    const created = c.ai.call<string[]>('covering.divide', {
      roomId,
      surface,
      zone: 0,
      dir: 'free',
      a: { u: 0, v: v1 - 600 },
      b: { u: length, v: v1 - 100 },
    });
    c.ai.call('covering.setPart', { roomId, surface, partId: must(created[2]), typeId: 'cov-paint-beige' });
    const r = run();
    expect(r.dividers.map((d) => d.dir)).toEqual(['free']);
    const upper = must(r.parts.find((p) => p.typeId === 'cov-paint-beige'));
    // Nad šikmou čarou trojúhelník s lichoběžníkem: délka × (600 + 100) / 2.
    expect(upper.area).toBeCloseTo((length * 350) / 1e6, 1);
    expect(upper.shape).toBe('polygon');
  });

  it('navrh-deleni-ploch D3: koupelna – v podlaze pás sprchy 900 u pravého okraje jinou dlažbou, m² z dotazu', () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    c.ai.call('covering.assign', { roomId, place: 'floor', typeId: 'cov-floor-tiles-600' });
    const floor = { roomId, surface: 'floor' };
    const created = c.ai.call<string[]>('covering.divide', {
      ...floor,
      zone: 0,
      dir: 'v',
      d: 900,
      from: 'end',
    });
    c.ai.call('covering.setPart', { ...floor, partId: must(created[2]), typeId: 'cov-tiling-300x600' });
    const r = must(
      c.ai.call<{ runs: { v0: number; v1: number; parts: Part[] }[] }>('covering.division', floor).runs[0],
    );
    const shower = must(r.parts.find((p) => p.typeId === 'cov-tiling-300x600'));
    // Pás 900 × hloubka místnosti (obálka podlahy v půdorysu).
    expect(shower.area).toBeCloseTo((900 * (r.v1 - r.v0)) / 1e6, 1);
  });

  it('D3b: co jde myší v půdorysu a ve výkresu obkladu – dělit podlahu bodem, posunout čáru, sloučit, strop', () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    c.ai.call('covering.assign', { roomId, place: 'floor', typeId: 'cov-floor-tiles-600' });
    const floor = { roomId, surface: 'floor' };
    const parts = () =>
      must(c.ai.call<{ runs: { parts: Part[] }[] }>('covering.division', floor).runs[0]).parts;
    // Klik nástrojem Dělit svisle (bod půdorysu = bod roviny podlahy), Shift = přes celou podlahu.
    const [line] = c.ai.call<string[]>('covering.divide', {
      ...floor,
      at: { u: 2000, v: 1500 },
      dir: 'v',
      extent: 'surface',
    });
    c.ai.call('covering.divide', { ...floor, at: { u: 1000, v: 1500 }, dir: 'h' });
    expect(parts()).toHaveLength(3);
    // Tah čáry = moveDivider, Shift+klik dvou dílů + Sloučit = mergeParts.
    c.ai.call('covering.moveDivider', { ...floor, dividerId: must(line), d: 2500, from: 'start' });
    const [a, b] = parts();
    c.ai.call('covering.mergeParts', { ...floor, parts: [must(a).id, must(b).id] });
    expect(parts()).toHaveLength(2);
    // Strop ve výkresu obkladu: stejný příkaz s plochou ceiling (rovina zespodu, v = −y).
    const ceiling = { roomId, surface: 'ceiling' };
    type Run = { v0: number; v1: number; parts: Part[] };
    const run = () => must(c.ai.call<{ runs: Run[] }>('covering.division', ceiling).runs[0]);
    const v = (run().v0 + run().v1) / 2;
    c.ai.call('covering.divide', { ...ceiling, at: { u: 2000, v }, dir: 'h' });
    expect(run().parts).toHaveLength(2);
  });
});
