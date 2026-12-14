import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { buildSample } from './build.ts';
import {
  TILE_DRAWING_KEY_PLAN_SCENE,
  TILE_DRAWING_ORPHAN_SCENE,
  TILE_DRAWING_PICK_VIEWS_SCENE,
  TILE_DRAWING_SCENE,
  WALL_VIEW_EDIT_SCENE,
} from './scenes-vykres-obkladu.ts';
import { faceMissing } from '../room-elevation/face-missing.ts';

describe('rozhodnuti-prvky-stavby / 9 spárořez: ukázka vykres-obkladu', () => {
  it('koupelna má výkres celé místnosti (4 stěny, dlažba, strop) a výkres jen příčky se dveřmi', () => {
    const m = buildSample(TILE_DRAWING_SCENE, sequentialIds());
    const list = Object.values(m.roomElevations);
    expect(list.map((e) => e.face === null)).toEqual([true, false]);
    const texts = (id: string) =>
      drawRoomElevation(m, id).primitives.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    const all = texts(list[0]!.id);
    for (const t of ['Pohled A', 'Pohled B', 'Pohled C', 'Pohled D', 'Podlaha']) expect(all).toContain(t);
    // Strop je ve výkresu celé místnosti vždy (rozhodnutí uživatele 2026-12-07 / D).
    expect(all).toContain('Strop – pohled nahoru (zrcadlově)');
    expect(texts(list[1]!.id).filter((t) => t.startsWith('Pohled '))).toHaveLength(1);
    expect(drawRoomElevation(m, list[0]!.id).skipped).toEqual([]);
  });
});

describe('fronta-nalezu R1207-5: scéna vykres-bez-steny', () => {
  it('R1207-5: výkres příčky je bez stěny (faceMissing), výkres celé místnosti ne', () => {
    const m = buildSample(TILE_DRAWING_ORPHAN_SCENE, sequentialIds());
    const views = Object.values(m.roomElevations);
    expect(views.map((e) => faceMissing(m, e))).toEqual([false, true]);
  });
});

describe('navrh-pohled-steny-edit 5: scéna pohled-steny-edit', () => {
  it('obklad místnosti do 1302, jedna stěna (sprcha) má vlastní zóny ke stropu a svůj výkres', () => {
    const m = buildSample(WALL_VIEW_EDIT_SCENE, sequentialIds());
    const bath = Object.values(m.rooms).find((r) => r.name === 'Koupelna')!;
    expect(bath.coverings?.wallZones?.[1]).toEqual({ typeId: 'cov-tiling-300x600', top: 1302 });
    const own = Object.values(bath.coverings?.wallOverrides ?? {});
    expect(own).toHaveLength(1);
    expect(own[0]![2]).toEqual({ typeId: 'cov-tiling-300x600', top: null });
    const views = Object.values(m.roomElevations);
    expect(views.map((e) => e.name)).toContain('Sprcha');
    for (const e of views) expect(drawRoomElevation(m, e.id).skipped).toEqual([]);
  });
});

describe('fronta PR1210-1, PR1210-2: scéna obklad-vyrezy', () => {
  it('fronta PR1210-1: místnost 1.02 s příčkou – půdorys s písmeny A–H a razítkem, výřezy bez posunu', () => {
    const m = buildSample(TILE_DRAWING_KEY_PLAN_SCENE, sequentialIds());
    const e = Object.values(m.roomElevations)[0]!;
    const d = drawRoomElevation(m, e.id);
    const marks = d.primitives.flatMap((p) =>
      p.kind === 'text' && p.source.role === 'písmeno stěny' ? [p.text] : [],
    );
    expect(marks.sort()).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    expect(d.primitives.some((p) => p.kind === 'text' && p.text === '1.02')).toBe(true);
    expect(d.skipped).toEqual([]);
    expect(e.offsets).toBeUndefined();
  });
});

describe('VO4: scéna vyber-pohledu', () => {
  it('VO4: výkres bez pohledu B a podlahy, druhý úplný výkres „(2)“, kresba bez chyb', () => {
    const m = buildSample(TILE_DRAWING_PICK_VIEWS_SCENE, sequentialIds());
    const full = Object.values(m.roomElevations).filter((e) => e.face === null);
    expect(full.map((e) => e.hidden?.length ?? 0)).toEqual([2, 0]);
    expect(full[1]!.name).toBe(`${full[0]!.name} (2)`);
    const texts = drawRoomElevation(m, full[0]!.id).primitives.flatMap((p) =>
      p.kind === 'text' ? [p.text] : [],
    );
    expect(texts).not.toContain('Pohled B');
    expect(texts).not.toContain('Podlaha');
    expect(texts).toContain('Pohled C');
    expect(drawRoomElevation(m, full[0]!.id).skipped).toEqual([]);
  });
});
