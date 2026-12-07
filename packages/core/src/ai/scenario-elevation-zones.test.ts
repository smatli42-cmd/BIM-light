// AI scénář úpravy povrchů v pohledu na stěnu (návrh pohled-steny-edit, základy 6, 15): koupelna se třemi
// různými stěnami – obklad místnosti do celé řady podle doporučené výšky, sprcha do stropu jen na jedné
// stěně, listela rozdělením zóny, sjednocení – jen JSON voláními, stejné příkazy jako myš ve výkresu.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Snap {
  v: number;
  kind: string;
  label: string;
}
interface FaceZones {
  own: boolean;
  zones: { typeId: string | null; top: number | null }[];
  boundaries: { index: number; top: number; snaps: Snap[] }[];
}
interface Panel {
  mark: string;
  wallId?: string;
  side?: string;
}

describe('AI scénář: povrchy stěn ve výkresu obkladu', () => {
  it('výška obkladu na celou řadu, sprcha do stropu na jedné stěně, listela, sjednocení', () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
      name: 'Koupelna',
    });
    c.ai.call('covering.setZones', {
      roomId,
      zones: [
        { typeId: 'cov-tiling-300x600', top: 1500 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.ai.call('roomElevation.create', { roomId });
    const panels = must(c.ai.call<{ panels: Panel[] }[]>('roomElevation.list', { roomId })[0]).panels;
    const [a, b] = panels.filter((p) => p.wallId);
    const zonesOf = (p: Panel | undefined) =>
      c.ai.call<FaceZones>('covering.faceZones', { roomId, wallId: must(p).wallId, side: must(p).side });

    // Výška obkladu celé místnosti: nejbližší celá řada nad 1500 z doporučených výšek.
    const row = must(must(zonesOf(a).boundaries[0]).snaps.find((s) => s.kind === 'row' && s.v >= 1500));
    expect(row.v).toBe(1804);
    c.ai.call('covering.setZone', { roomId, index: 0, top: row.v });
    expect(zonesOf(b).zones[0]?.top).toBe(1804);

    // Sprcha: stěna B obložená až ke stropu (jen ta stěna – vlastní zóny se založí).
    c.ai.call('covering.setZone', {
      roomId,
      wallId: must(b).wallId,
      side: must(b).side,
      index: 1,
      typeId: 'cov-tiling-300x600',
    });
    expect(zonesOf(b)).toMatchObject({ own: true });
    expect(zonesOf(a)).toMatchObject({ own: false, zones: [{ top: 1804 }, { typeId: 'cov-paint-white' }] });

    // Listela (pás jiného typu) ve výšce 1200 na celé místnosti, pak sloučení zpět.
    c.ai.call('covering.splitZone', { roomId, at: 1200, typeId: 'cov-paint-white' });
    expect(zonesOf(a).zones.map((z) => z.top)).toEqual([1200, 1804, null]);
    c.ai.call('covering.removeZone', { roomId, index: 1 });
    expect(zonesOf(a).zones.map((z) => z.top)).toEqual([1200, null]);

    c.ai.call('covering.clearOverrides', { roomId });
    expect(zonesOf(b).own).toBe(false);
  });
});
