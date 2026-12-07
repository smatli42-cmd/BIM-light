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

  it('připomínky 2026-12-07 / C: každá stěna vlastní pruhy, svislé dělení (kout sprchy), čtverec uprostřed s vlastním spárořezem', () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    const tiles = 'cov-tiling-300x600';
    c.ai.call('covering.setZones', {
      roomId,
      zones: [
        { typeId: tiles, top: 1500 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.ai.call('roomElevation.create', { roomId });
    const panels = must(c.ai.call<{ panels: Panel[] }[]>('roomElevation.list', { roomId })[0]).panels;
    const [a, b] = panels.filter((p) => p.wallId);
    const face = (p: Panel | undefined) => ({ roomId, wallId: must(p).wallId, side: must(p).side });
    type Regions = FaceZones & {
      length: number;
      regions: { id: string; u0: number; u1: number; v1: number }[];
    };
    const zonesOf = (p: Panel | undefined) => c.ai.call<Regions>('covering.faceZones', face(p));

    // Stěna A tři pruhy (sokl, obklad, malba), stěna B dál dva – vlastní zóny jen stěny A.
    c.ai.call('covering.splitZone', { ...face(a), at: 100, typeId: 'cov-skirting-tiles' });
    c.ai.call('covering.setZone', { ...face(a), index: 0, typeId: 'cov-skirting-tiles' });
    c.ai.call('covering.setZone', { ...face(a), index: 1, typeId: tiles });
    expect(zonesOf(a).zones).toHaveLength(3);
    expect(zonesOf(b).zones).toHaveLength(2);

    // Svislé dělení stěny B: posledních 900 mm (kout sprchy) obklad až ke stropu.
    const len = zonesOf(b).length;
    const [shower] = c.ai.call<string[]>('covering.addRegion', {
      ...face(b),
      u0: len - 900,
      u1: len,
      typeId: tiles,
    });
    expect(zonesOf(b).regions).toEqual([expect.objectContaining({ id: shower, u0: len - 900, u1: len })]);

    // Čtverec 600 × 600 uprostřed stěny A (zrcadlo / mozaika) s počátkem spárořezu ve svém středu.
    const mid = zonesOf(a).length / 2;
    const [sq] = c.ai.call<string[]>('covering.addRegion', {
      ...face(a),
      u0: mid - 300,
      u1: mid + 300,
      v0: 900,
      v1: 1500,
      typeId: tiles,
    });
    c.ai.call('covering.setOrigin', { ...face(a), place: 'wall', region: sq, at: { x: mid, y: 900 } });
    const pts = c.ai.call<{ region?: string; cross: { x: number; y: number } }[]>('covering.originPoints', {
      ...face(a),
      place: 'wall',
    });
    expect(pts.find((x) => x.region === sq)?.cross).toEqual({ x: mid, y: 900 });
    const tiled = c.ai.call<{ surfaces: { region?: string; originKey: string | null }[] }[]>(
      'covering.tiles',
      {
        roomId,
      },
    );
    // Plocha má vlastní počátek jako svou jedinou část p0 (rozhodnutí uživatele 2026-12-07 / 2).
    const key = `${must(a).wallId}:${must(a).side}#${sq}/p0`;
    expect(must(tiled[0]).surfaces.some((t) => t.region === sq && t.originKey === key)).toBe(true);

    c.ai.call('covering.removeRegion', { ...face(b), regionId: shower });
    expect(zonesOf(b).regions).toEqual([]);
  });
});
