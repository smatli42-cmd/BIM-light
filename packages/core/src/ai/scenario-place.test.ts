// AI scénář kreslení krovu v půdorysu (požadavek uživatele 2026-11-28): stojatá stolice jen příkazy metod
// umístění – stejné jako kliky nástroje Trám (pozednice na zeď, vaznice pod krokvemi, sloupek k vaznici,
// pásek 45°, krokev do střechy, párová kleština).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Row {
  id: string;
  role: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
  place: { kind: string } | null;
  offStorey: boolean;
}

describe('AI scénář: krov kreslený v půdorysu', () => {
  it('pozednice, vaznice pod krokvemi, sloupek k vaznici, pásek, krokve a kleština', () => {
    const c = start();
    const walls = c.ai.call<string[]>('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      points: [
        { x: 0, y: 0 },
        { x: 10000, y: 0 },
        { x: 10000, y: 8000 },
        { x: 0, y: 8000 },
      ],
      closed: true,
      height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: 800 } },
    });
    const typeId = must(
      c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'),
    ).id;
    const [roofId] = c.ai.call<string[]>('roof.create', {
      storeyId: c.storeyId,
      typeId,
      fromWalls: { point: { x: 5000, y: 4000 } },
      shape: 'gable',
      slope: 45,
    });
    const plates = c.ai.call<string[]>('beam.onWall', { wallIds: [walls[0], walls[2]], align: 'inner' });
    const [purlin] = c.ai.call<string[]>('beam.create', {
      storeyId: c.storeyId,
      role: 'purlin',
      vAlign: 'top',
      start: { x: 0, y: 2000, z: 0 },
      end: { x: 10000, y: 2000, z: 0 },
      underRoof: roofId,
    });
    const [post] = c.ai.call<string[]>('beam.post', {
      storeyId: c.storeyId,
      point: { x: 2500, y: 2000 },
      topId: purlin,
    });
    c.ai.call('beam.brace', { postId: post, purlinId: purlin, side: 1, angle: 45 });
    const [a] = c.ai.call<string[]>('beam.rafterAt', { roofId, point: { x: 2500, y: 1000 } });
    const [b] = c.ai.call<string[]>('beam.rafterAt', { roofId, point: { x: 2500, y: 7000 } });
    const pair = c.ai.call<string[]>('beam.collarPair', { rafterIds: [a, b], z: 2300 });
    const rows = c.ai.call<Row[]>('beam.list');
    const row = (id: string | undefined) => must(rows.find((r) => r.id === id));
    expect(plates.map((id) => row(id).place?.kind)).toEqual(['wall', 'wall']);
    expect(row(purlin).start.z).toBe(2800);
    expect(row(purlin).place?.kind).toBe('underRoof');
    const top = c.ai.call<{ point: { z: number } }[]>('beam.ends', { beamId: post });
    expect(Math.round(must(top[1]).point.z)).toBe(2600);
    expect(rows.filter((r) => r.role === 'brace')).toHaveLength(1);
    expect(pair).toHaveLength(2);
    expect(rows.every((r) => !r.offStorey)).toBe(true);
  });
});
