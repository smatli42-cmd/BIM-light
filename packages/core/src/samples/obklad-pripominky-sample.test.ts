import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { elevationPanels } from '../room-elevation/panels.ts';
import { legendRows } from '../room-elevation/legend-rows.ts';
import { buildSample } from './build.ts';
import { TILE_LEGEND_SCENE, TILE_ORIGIN_SCENE } from './scenes-obklad-pripominky.ts';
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
  it('B: stěna s oknem má počátek na ose okna (scéna nad hranou soklu, dům u podlahy)', () => {
    for (const [sample, y] of [
      [TILE_ORIGIN_SCENE, 100],
      [HOUSE, 0],
    ] as const) {
      const m = buildSample(sample, sequentialIds());
      const bath = Object.values(m.rooms).find((r) => r.name === 'Koupelna')!;
      const view = Object.values(m.roomElevations).find((e) => e.roomId === bath.id && e.face === null)!;
      const o = elevationOrigins(m, view.id).find((x) => x.panel.openings.some((q) => q.v0 > 500))!;
      const axis = originSnaps(bath, o.panel).u.find((x) => x.label === 'osa otvoru')!.value;
      expect(o.origin.x).toBeCloseTo(axis);
      expect(o.origin.y).toBeCloseTo(y);
    }
  });
});
