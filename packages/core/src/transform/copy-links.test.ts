// Vazby kopií a mazání: povrchy místnosti na stěnách (26-3, 27-4), trám pod střechou jiného podlaží (K7-2),
// podlaží zábradlí na hostiteli (25-2), výběr nad velkým počtem bodů (07-5).
import { describe, expect, it } from 'vitest';
import type { Beam } from '../beam/types.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { project, roomWalls } from '../clipboard/testing.ts';
import { boundsOf } from '../selection/rect.ts';
import { fixture } from '../testing/fixture.ts';

function tiledRoom() {
  const p = project(1);
  const walls = roomWalls(p);
  const [roomId = ''] = p.run('room.create', { storeyId: p.storeyId, point: vec(2000, 1500) });
  const typeId = p.byName('coveringTypes', 'Obklad 300×600 bílý');
  for (const wallId of [walls[0], walls[1]])
    p.run('covering.assign', { roomId, place: 'walls', typeId, wallId, side: 'ref' });
  const keys = (id: Id) => Object.keys(p.model.rooms[id]?.coverings?.wallOverrides ?? {});
  return { p, walls, roomId, keys };
}

describe('fronta 26-3, 27-4: povrchy místnosti na stěnách', () => {
  it('fronta 26-3: kopie samotné místnosti nepřevezme obklady stěn, které s ní nejdou', () => {
    const { p, walls, roomId, keys } = tiledRoom();
    const [copy = ''] = p.run('selection.copy', { roomIds: [roomId], vector: vec(500, 0) });
    expect(keys(copy)).toEqual([]);
    expect(keys(roomId)).toEqual([`${walls[0]}:ref`, `${walls[1]}:ref`]);
  });

  it('fronta 27-4: smazaná stěna vezme své povrchy s sebou, ostatní zůstanou', () => {
    const { p, walls, roomId, keys } = tiledRoom();
    p.run('selection.delete', { wallIds: [walls[0]] });
    expect(keys(roomId)).toEqual([`${walls[1]}:ref`]);
  });
});

describe('fronta K7-2: trám seříznutý střechou zkopírovaný na jiné podlaží', () => {
  const setup = (upperRoof: boolean) => {
    const f = fixture();
    const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const typeId = Object.values(f.model.roofTypes)[0]!.id;
    const roof = (storeyId: string) =>
      f.run('roof.create', {
        storeyId,
        typeId,
        rect: { a: vec(0, 0), b: vec(10000, 8000) },
        shape: 'gable',
        slope: 40,
      })[0]!;
    const low = roof(f.storeyId);
    const high = upperRoof ? roof(up) : undefined;
    const [beamId] = f.run('beam.create', {
      storeyId: f.storeyId,
      start: { x: 5000, y: 1000, z: 0 },
      end: { x: 5000, y: 7000, z: 0 },
      endCut: { kind: 'roof', roofId: low },
    });
    const [copy = ''] = f.run('selection.copy', { beamIds: [beamId], storeyId: up, vector: vec(0, 0) });
    return { high, beam: f.model.elements[copy] as Beam };
  };

  it('fronta K7-2: seřízne ho střecha cílového podlaží', () => {
    const { high, beam } = setup(true);
    expect(beam.endCut).toEqual({ kind: 'roof', roofId: high });
    expect(beam.startCut).toBeUndefined();
  });

  it('fronta K7-2: bez střechy nad cílem zůstane konec kolmý', () => {
    expect(setup(false).beam.endCut).toBeUndefined();
  });
});

describe('fronta 25-2: podlaží zábradlí', () => {
  it('fronta 25-2: zábradlí na schodišti nejde přepsat na jiné podlaží, volné ano', () => {
    const f = fixture();
    const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(0, 0),
      railings: 'left',
    });
    const railingId = Object.keys(f.model.railings)[0]!;
    expect(() => f.run('railing.update', { railingId, storeyId: up })).toThrow(/jiného podlaží/);
    const [free = ''] = f.run('railing.create', {
      storeyId: f.storeyId,
      segments: [{ kind: 'free', points: [vec(0, 5000), vec(3000, 5000)] }],
    });
    f.run('railing.update', { railingId: free, storeyId: up });
    expect(f.model.railings[free]?.storeyId).toBe(up);
  });
});

describe('fronta 07-5: meze velkého výkresu', () => {
  it('fronta 07-5: 300 000 bodů výpočet nepoloží', () => {
    const pts = Array.from({ length: 300000 }, (_, i) => ({ x: i, y: i }));
    expect(boundsOf(pts)).toEqual({ x0: 0, y0: 0, x1: 299999, y1: 299999 });
  });
});
