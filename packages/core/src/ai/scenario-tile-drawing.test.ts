// AI scénář výkres obkladu (prvky stavby 9, základy 6, 15, 26): rozvinutý pohled koupelny – založení pro
// celou místnost a pro jednu stěnu, stěny A–D a otvory z dotazu, posun počátku spárořezu stejným příkazem
// jako v půdorysu, podrobnost a měřítko, smazání, posun výřezů výkresu – jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Panel {
  mark: string;
  place: string;
  wallId?: string;
  side?: string;
  width: number;
  height: number;
  openings: { openingId: string; v0: number; v1: number }[];
  origins: { originKey: string | null; offset: { x: number; y: number }; narrow: number }[];
}
interface Elevation {
  id: string;
  name: string;
  face: string | null;
  faceMissing: boolean;
  scale: number;
  panels: Panel[];
  legend: { mark: string; typeId: string; name: string; format: string | null; whole: number | null }[];
}

describe('AI scénář: výkres obkladu', () => {
  it('rozvinutý pohled koupelny, pohled na jednu stěnu, posun počátku, podrobnost, smazání', () => {
    const c = start();
    const walls = room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
      name: 'Koupelna',
    });
    c.ai.call('opening.create', {
      wallId: must(walls[1]),
      offset: 2000,
      width: 900,
      height: 600,
      sill: 1500,
    });
    c.ai.call('covering.setZones', {
      roomId,
      zones: [
        { typeId: 'cov-tiling-300x600', top: 2100 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.ai.call('covering.assign', { roomId, place: 'floor', typeId: 'cov-floor-tiles-600' });

    const [id] = c.ai.call<string[]>('roomElevation.create', { roomId });
    const list = () => c.ai.call<Elevation[]>('roomElevation.list', { roomId });
    const e = must(list()[0]);
    expect(e.scale).toBe(25);
    expect(e.face).toBeNull();
    // Podlaha (dlažba) a strop vždy (krok D 2026-12-07: malba stropu do množství barvy).
    expect(e.panels.map((p) => p.mark)).toEqual(['A', 'B', 'C', 'D', '', '']);
    const withWindow = must(e.panels.find((p) => p.openings.length));
    expect(must(withWindow.openings[0]).v0).toBe(1500);

    // Počátek spárořezu stěny s oknem: stejný příkaz jako v půdorysu, posun se ukáže v dotazu.
    c.ai.call('covering.setOrigin', {
      roomId,
      place: 'wall',
      wallId: withWindow.wallId,
      side: withWindow.side,
      offset: { x: 150, y: 0 },
    });
    const moved = must(list()[0]).panels.find((p) => p.wallId === withWindow.wallId);
    expect(must(moved?.origins[0]).offset).toEqual({ x: 150, y: 0 });

    const [one] = c.ai.call<string[]>('roomElevation.create', {
      roomId,
      wallId: withWindow.wallId,
      side: withWindow.side,
    });
    expect(must(list().find((x) => x.id === one)).panels).toHaveLength(1);
    c.ai.call('roomElevation.update', {
      roomElevationId: id,
      detail: 'fine',
      scale: 20,
      name: 'Koupelna – obklady',
    });
    expect(must(list().find((x) => x.id === id))).toMatchObject({ scale: 20, name: 'Koupelna – obklady' });
    // Přesměrování výkresu stěny (fronta R1207-5): jiná stěna místnosti; faceMissing hlásí stěnu, která zmizela.
    const other = must(e.panels.find((p) => p.wallId && p.wallId !== withWindow.wallId));
    c.ai.call('roomElevation.update', { roomElevationId: one, wallId: other.wallId, side: other.side });
    expect(must(list().find((x) => x.id === one))).toMatchObject({
      face: `${other.wallId}:${other.side}`,
      faceMissing: false,
    });
    c.ai.call('roomElevation.delete', { roomElevationId: one });
    expect(list()).toHaveLength(1);

    // Rozpiska pod výkresem (připomínky 2026-12-07 / A): AI přečte značky, formáty a počty jako v kresbě
    // a velikost vzorku / mezeru řádků nastaví v mm na papíře.
    const legend = must(list()[0]).legend;
    expect(legend.map((r) => r.name)).toEqual(expect.arrayContaining(['Obklad 300×600 bílý', 'Malba bílá']));
    const tiles = must(legend.find((r) => r.typeId === 'cov-tiling-300x600'));
    expect(tiles.format).toBe('300×600');
    expect(tiles.whole).toBeGreaterThan(0);
    c.ai.call('display.setPaperSizes', { paperSizes: { legendSwatch: 10, legendRowGap: 3 } });
    expect(() => c.ai.call('display.setPaperSizes', { paperSizes: { legendSwatch: -1 } })).toThrow();

    // Počátek spárořezu od osy okna a hrany soklu (připomínky 2026-12-07 / B): body z dotazu, příkaz s at.
    const where = { roomId, place: 'wall', wallId: withWindow.wallId, side: withWindow.side };
    type Snap = { value: number; label: string };
    const pts = () =>
      c.ai.call<{ cross: { x: number; y: number }; snaps: { u: Snap[]; v: Snap[] } }[]>(
        'covering.originPoints',
        where,
      );
    const axis = must(must(pts()[0]).snaps.u.find((x) => x.label === 'osa otvoru')).value;
    const edge = must(must(pts()[0]).snaps.v.find((x) => x.label === 'hrana zóny')).value;
    c.ai.call('covering.setOrigin', { ...where, at: { x: axis, y: edge } });
    // Na bod přijde křížení spár (křížek), ne střed dlaždice (rozhodnutí uživatele 2026-12-07 / 1).
    expect(must(pts()[0]).cross).toEqual({ x: axis, y: edge });

    // Výřezy výkresu (fronta PR1210-2): AI přečte výřezy, posune orientační půdorys a vrátí rozmístění.
    type Vp = {
      key: string;
      kind: string;
      label: string;
      box: { x0: number; y1: number };
      offset: { x: number; y: number };
    };
    const vps = () => c.ai.call<Vp[]>('roomElevation.viewports', { roomElevationId: id });
    const plan = must(vps().find((v) => v.kind === 'plan'));
    c.ai.call('roomElevation.moveViewport', { roomElevationId: id, key: plan.key, by: { x: 0, y: -1000 } });
    expect(must(vps().find((v) => v.kind === 'plan')).offset).toEqual({ x: 0, y: -1000 });
    c.ai.call('roomElevation.resetLayout', { roomElevationId: id });
    expect(must(vps().find((v) => v.kind === 'plan')).box).toEqual(plan.box);

    // VO4: AI odebere pohled B z výkresu (jeden příkaz), dotaz ukáže skryté, hidden [] vrátí vše.
    const b = must(vps().find((v) => v.label === 'Pohled B'));
    c.ai.call('roomElevation.update', { roomElevationId: id, hidden: [b.key] });
    expect(vps().some((v) => v.key === b.key)).toBe(false);
    type Hid = { id: string; hidden: { key: string; label: string }[] };
    const hid = () => must(c.ai.call<Hid[]>('roomElevation.list', {}).find((x) => x.id === id)).hidden;
    expect(hid()).toEqual([{ key: b.key, label: 'Pohled B' }]);
    c.ai.call('roomElevation.update', { roomElevationId: id, hidden: [] });
    expect(hid()).toEqual([]);
  });
});
