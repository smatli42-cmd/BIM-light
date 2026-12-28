// AI scénář – plocha místnosti pod vikýřem (nález z praxe 2026-12-28): boky vikýře stojí na šikmině a k podlaze
// nesahají, přesto se jejich půdorys odečítal z plochy místnosti. Místnost pod valbovou střechou 22°.
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../covering/surfaces.ts';
import { must, start } from './scenario-helpers.ts';

const P = 'prvky stavby 9 / nález 2026-12-28';
const [W, D, KNEE] = [7400, 9100, 1700];

interface RoomRow {
  id: string;
  state: string;
  area: number;
  floorArea: number;
  perimeter: number;
  volume: number;
  holes: unknown[];
}
interface DormerRow {
  id: string;
  parts: Record<string, string>;
}

/** Místnost W × D po vnitřním líci, valbová střecha 22° nad nadezdívkou, v líci fasády y = 0 vikýř. */
function attic(knee = KNEE) {
  const c = start();
  const height = { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: knee } };
  const walls = c.ai.call<string[]>('wall.chain', {
    ...{ storeyId: c.storeyId, typeId: c.typeId, height, closed: true },
    points: [
      { x: 0, y: 0 },
      { x: 0, y: D },
      { x: W, y: D },
      { x: W, y: 0 },
    ],
  });
  const types = c.ai.call<{ id: string; mark: string }[]>('roofType.list');
  const [roofId] = c.ai.call<string[]>('roof.create', {
    ...{ storeyId: c.storeyId, typeId: must(types.find((t) => t.mark === 'R1')).id },
    ...{ rect: { a: { x: -300, y: -300 }, b: { x: W + 300, y: D + 300 } }, shape: 'hip', slope: 22 },
    refOffset: knee,
  });
  c.ai.call('wall.attachRoof', { wallIds: walls, roofId });
  const [roomId] = c.ai.call<string[]>('room.create', {
    storeyId: c.storeyId,
    point: { x: W / 2, y: D / 2 },
  });
  const room = () => must(c.ai.call<RoomRow[]>('room.list', {}).find((r) => r.id === roomId));
  const dormer = (p: Record<string, unknown> = {}) => {
    c.ai.call('dormer.create', {
      ...{ roofId, edge: 0, along: (W + 600) / 2, front: 'facade', eaveDistance: 0, width: 3000 },
      ...{ frontHeight: knee + 900, roofTo: 'slope', slope: 3, window: false, ...p },
    });
    return must(c.ai.call<DormerRow[]>('dormer.list', {})[0]);
  };
  return { c, room, dormer, walls, roomId: must(roomId), roofId: must(roofId) };
}

const FULL = (W * D) / 1e6;

describe(`AI scénář: ${P}`, () => {
  it(`${P}: boky vikýře nad šikminou plochu ani obvod místnosti nezmenší`, () => {
    const a = attic();
    expect(a.room()).toMatchObject({ area: 67.34, perimeter: 2 * (W + D) });
    const before = a.room().volume;
    a.dormer();
    expect(a.room()).toMatchObject({ area: 67.34, perimeter: 2 * (W + D), holes: [] });
    expect(a.room().volume).toBeGreaterThan(before);
  });

  it(`${P}: totéž u vikýře odpojeného na běžné stěny, i se spodkem stěn zvednutým na 1 200`, () => {
    const a = attic();
    const d = a.dormer();
    a.c.ai.call('dormer.detach', { dormerIds: [d.id] });
    expect(a.room()).toMatchObject({ area: 67.34, perimeter: 2 * (W + D) });
    const wallIds = [must(d.parts['cheekA']), must(d.parts['cheekB'])];
    a.c.ai.call('wall.setHeight', {
      wallIds,
      height: { baseOffset: 1200, top: { kind: 'height', value: 3000 } },
    });
    expect(a.room().area).toBeCloseTo(FULL, 2);
  });

  it(`${P}: nízká nadezdívka – pod vikýřem se započítá i pás, kde by jinak bylo pod 1,30 m`, () => {
    const a = attic(1000);
    const before = a.room();
    a.dormer({ frontHeight: 1900 });
    const after = a.room();
    expect(after.floorArea).toBe(67.34);
    // Šířka mezi boky (bez tloušťky stěn 3000 − 2 × bok) × pás pod hranicí 1,30 m u okapu.
    expect(after.area).toBeGreaterThan(before.area + 0.5);
    expect(after.area).toBeLessThan(67.34);
  });

  it(`${P}: líce boků vikýře zůstávají ve výkazu povrchů a kreslí se jako dřív`, () => {
    const a = attic();
    const d = a.dormer();
    const ids = [must(d.parts['cheekA']), must(d.parts['cheekB'])];
    const m = a.c.ai.model();
    const rows = roomSurfaces(m, must(m.rooms[a.roomId]));
    for (const id of ids)
      expect(rows.filter((r) => r.wallId === id).reduce((s, r) => s + r.area, 0)).toBeGreaterThan(0.3e6);
  });
});
