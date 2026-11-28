// AI scénář střech S3 (zadání koordinátora 2026-11-28): stěny pod střechou (štít, nadezdívka) a podkroví
// podle ČSN 73 4301 – jen JSON voláními nástrojů, stejný výsledek jako tlačítky v info boxu.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface TopRow {
  wallId: string;
  attachedRoofId: string | null;
  roofAboveId: string | null;
  flatTop: number;
  minTop: number;
  maxTop: number;
  profile: { x: number; z: number }[];
}
interface RoomRow {
  id: string;
  area: number;
  floorArea: number;
  attic: { lowArea: number; limit: number; lowHeadroom: boolean; limitLines: unknown[] } | null;
}

/** Místnost 6 × 4 m (Zdivo 300), nadezdívka 1000, sedlová střecha 40° podle obrysu budovy, ref. čára 1000. */
function setup() {
  const c = start();
  const walls = room(c);
  c.ai.call('wall.setHeight', {
    wallIds: walls,
    height: { baseOffset: 0, top: { kind: 'height', value: 1000 } },
  });
  const typeId = must(
    c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'),
  ).id;
  const [roofId] = c.ai.call<string[]>('roof.create', {
    storeyId: c.storeyId,
    typeId,
    fromWalls: { point: { x: 3000, y: 2000 } },
    shape: 'gable',
    slope: 40,
    refOffset: 1000,
  });
  const tops = () => c.ai.call<TopRow[]>('wall.roofTop', { wallIds: walls });
  return { ...c, walls, roofId: must(roofId), tops };
}

describe('AI scénář: střechy S3 (stěny pod střechou, podkroví)', () => {
  it('S3 / stěny: dotaz najde střechu nad stěnami, attachRoof bez roofId – štítové zdi mají profil štítu', () => {
    const c = setup();
    expect(c.tops().every((t) => t.roofAboveId === c.roofId && t.attachedRoofId === null)).toBe(true);
    c.ai.call('wall.attachRoof', { wallIds: c.walls });
    const rows = c.tops();
    expect(rows.every((t) => t.attachedRoofId === c.roofId)).toBe(true);
    // Levá a pravá stěna (4 m) jsou štíty: profil nahoru a dolů, vrchol uprostřed.
    const gable = must(rows.find((t) => t.wallId === c.walls[0]));
    expect(gable.profile).toHaveLength(3);
    expect(must(gable.profile[1]).z).toBe(gable.maxTop);
    expect(gable.maxTop - gable.minTop).toBeGreaterThan(1500);
    // Horní (6 m) je okapová nadezdívka: vršek šikmo přes tloušťku, nad 1000 mm.
    const eave = must(rows.find((t) => t.wallId === c.walls[1]));
    expect(eave.maxTop).toBeGreaterThan(1000);
    expect(eave.maxTop - eave.minTop).toBeLessThan(300);
  });

  it('S3 / stěny: změna sklonu střechy stěny přepočítá, detachRoof vrátí vršek 1000', () => {
    const c = setup();
    c.ai.call('wall.attachRoof', { wallIds: c.walls, roofId: c.roofId, offset: -20 });
    const before = must(c.tops()[0]).maxTop;
    c.ai.call('roof.update', { roofIds: [c.roofId], slope: 30 });
    expect(must(c.tops()[0]).maxTop).toBeLessThan(before);
    c.ai.call('wall.detachRoof', { wallIds: c.walls });
    expect(c.tops().map((t) => [t.attachedRoofId, t.maxTop])).toEqual(c.walls.map(() => [null, 1000]));
  });

  it('S3 / podkroví: room.list – plocha bez části pod 1,30 m, čára hranice; hranice 1,20 m v projektu', () => {
    const c = setup();
    const [id] = c.ai.call<string[]>('room.create', { storeyId: c.storeyId, point: { x: 3000, y: 2000 } });
    const r = () => must(c.ai.call<RoomRow[]>('room.list').find((x) => x.id === id));
    expect(r().floorArea).toBe(24);
    expect(r().attic?.limit).toBe(1300);
    expect(r().area).toBeLessThan(24);
    expect(r().area + (r().attic?.lowArea ?? 0)).toBeCloseTo(24, 1);
    expect(r().attic?.limitLines).toHaveLength(2);
    const before = r().area;
    c.ai.call('project.setRoomAreaRules', { atticLimit: 1200 });
    expect(r().area).toBeGreaterThan(before);
    expect(r().attic?.limit).toBe(1200);
  });
});
