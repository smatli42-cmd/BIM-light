import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { elevationPanels } from '../room-elevation/panels.ts';
import { legendRows } from '../room-elevation/legend-rows.ts';
import { buildSample } from './build.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import {
  NICHE_CEILING_SCENE,
  TILE_LEGEND_SCENE,
  TILE_ORIGIN_SCENE,
  TILE_PARTS_SCENE,
  WALL_SPLIT_SCENE,
} from './scenes-obklad-pripominky.ts';
import { elevationParts } from '../room-elevation/regions.ts';
import { zoneBands, zonesFor } from '../covering/zones.ts';
import { HOUSE } from './house.ts';
import { elevationOrigins } from '../room-elevation/origins.ts';
import { originSnaps } from '../room-elevation/origin-snaps.ts';

describe('připomínky výkres obkladu 2026-12-07 / A: scéna rozpiska-obkladu', () => {
  it('A: rozpiska má 7 úprav (mozaika, metro, béžová malba navíc) a každá svůj vzorek', () => {
    const m = buildSample(TILE_LEGEND_SCENE, sequentialIds());
    const bath = Object.values(m.rooms).find((r) => r.name === 'Koupelna')!;
    const view = Object.values(m.roomElevations).find((e) => e.face === null)!;
    const rows = legendRows(m, elevationPanels(m, bath, null, 25));
    const names = rows.map((r) => r.type.name);
    for (const n of ['Mozaika 50×50 modrá', 'Obklad metro 200×100', 'Malba béžová'])
      expect(names).toContain(n);
    const d = drawRoomElevation(m, view.id);
    expect(d.skipped).toEqual([]);
    const swatches = d.primitives.filter((p) => p.source.role === 'vzorek úpravy' && p.kind === 'fill');
    expect(swatches).toHaveLength(rows.length);
  });
});

describe('připomínky výkres obkladu 2026-12-07 / B: scéna pocatek-sparorezu a dům', () => {
  it('B: stěna s oknem má křížení spár (křížek) na ose okna (scéna nad hranou soklu, dům u podlahy)', () => {
    for (const [sample, y] of [
      [TILE_ORIGIN_SCENE, 100],
      [HOUSE, 0],
    ] as const) {
      const m = buildSample(sample, sequentialIds());
      const bath = Object.values(m.rooms).find((r) => r.name === 'Koupelna')!;
      const view = Object.values(m.roomElevations).find((e) => e.roomId === bath.id && e.face === null)!;
      const wall = elevationOrigins(m, view.id).filter((x) => x.panel.openings.some((q) => q.v0 > 500));
      const axis = originSnaps(bath, wall[0]!.panel).u.find((x) => x.label === 'osa otvoru')!.value;
      // Posun dostala část obkladu, do které bod padl (rozhodnutí uživatele 2026-12-07 / 2).
      const o = wall.find((x) => Math.abs(x.cross.x - axis) < 0.01)!;
      expect(o.cross.x).toBeCloseTo(axis);
      expect(o.cross.y).toBeCloseTo(y);
    }
  });
});

describe('připomínky výkres obkladu 2026-12-07 / C: scéna deleni-steny a dům', () => {
  it('C: stěny se liší (3 a 2 pruhy), kout sprchy a čtverec jsou plochy s vlastním spárořezem; dům má kout sprchy', () => {
    const m = buildSample(WALL_SPLIT_SCENE, sequentialIds());
    const bath = Object.values(m.rooms).find((r) => r.name === 'Koupelna')!;
    const view = Object.values(m.roomElevations).find((e) => e.face === null)!;
    const panels = elevationPanels(m, bath, null, 25).filter((p) => p.wallId);
    const bands = (i: number) => zoneBands(zonesFor(bath, panels[i]!.wallId!, panels[i]!.side!), 2500).length;
    expect([bands(0), bands(1)]).toEqual([3, 2]);
    const regions = elevationParts(m, view.id);
    expect(regions.map((r) => Math.round(r.rects[0]!.x1 - r.rects[0]!.x0))).toEqual([900, 600]);
    const own = elevationOrigins(m, view.id).filter((o) => o.region);
    expect(own).toHaveLength(2);
    expect(drawRoomElevation(m, view.id).skipped).toEqual([]);
    const house = buildSample(HOUSE, sequentialIds());
    const hb = Object.values(house.rooms).find((r) => r.name === 'Koupelna')!;
    const hv = Object.values(house.roomElevations).find((e) => e.roomId === hb.id && e.face === null)!;
    // Kout sprchy (stěna B) + tři pole stěny C (dělení ploch D1).
    const hp = elevationParts(house, hv.id).filter((x) => x.panel === hpanel(house, hb, 1));
    expect(hp).toHaveLength(1);
    expect(elevationParts(house, hv.id)).toHaveLength(4);
    const div = hb.coverings?.divisions?.[hp[0]!.surface];
    expect(div?.dividers.filter((d) => d.dir === 'v').map((d) => d.at.from)).toEqual(['start']);
  });
});

function hpanel(
  m: Parameters<typeof elevationPanels>[0],
  room: Parameters<typeof elevationPanels>[1],
  i: number,
) {
  return elevationPanels(m, room, null, 25).filter((p) => p.wallId)[i];
}

describe('rozhodnutí uživatele 2026-12-07 / 1–3: scéna krizek-sparorezu', () => {
  it('sokl za dveřmi má vlastní křížek na hraně dveří, před dveřmi své zarovnání; úzké řezy bez výplně', () => {
    const m = buildSample(TILE_PARTS_SCENE, sequentialIds());
    const view = Object.values(m.roomElevations).find((e) => e.face === null)!;
    const all = elevationOrigins(m, view.id);
    const wall = all.filter((o) => o.panel.openings.some((q) => q.v0 < 10));
    const door = wall[0]!.panel.openings.find((q) => q.v0 < 10)!;
    const sokl = wall.filter((o) => o.bounds && o.bounds.v1 <= 101);
    expect(sokl).toHaveLength(2);
    expect(sokl.some((o) => Math.abs(o.cross.x - door.u1) < 0.01 && Math.abs(o.cross.y) < 0.01)).toBe(true);
    expect(view.narrowCuts).toBeUndefined();
    const d = drawRoomElevation(m, view.id);
    expect(d.skipped).toEqual([]);
    expect(d.primitives.some((p) => p.source.role === 'úzký řez')).toBe(false);
  });
});

describe('připomínka uživatele 2026-12-07 / D: scéna nika-strop a dům', () => {
  it('strop v malbě ve výkresu, nika s pěti plochami; rozpiska sčítá malbu stěn i stropu', () => {
    for (const sample of [NICHE_CEILING_SCENE, HOUSE]) {
      const m = buildSample(sample, sequentialIds());
      const bath = Object.values(m.rooms).find((r) => r.name === 'Koupelna')!;
      const all = roomSurfaces(m, bath);
      const niche = all.filter((s) => s.place === 'jamb' && m.openings[s.openingId!]?.kind === 'niche');
      expect(new Set(niche.map((s) => s.jambPart))).toEqual(
        new Set(['left', 'right', 'head', 'sill', 'back']),
      );
      const panels = elevationPanels(m, bath, null, 25);
      expect(panels.some((p) => p.place === 'ceiling')).toBe(true);
      const view = Object.values(m.roomElevations).find((e) => e.roomId === bath.id && e.face === null)!;
      expect(drawRoomElevation(m, view.id).skipped).toEqual([]);
    }
  });
});
