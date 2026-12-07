// AI scénář typů úprav povrchů (prvky stavby 9, základy 6, 15, 21): knihovna, načtení, nový typ s vazbou
// a natočením, přejmenování, smazání používaného typu s náhradou – jen JSON voláními, stejně jako okno typů.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface TypeRow {
  id: string;
  name: string;
  kind: string;
  tile: { width: number; bond?: string; rotation?: number } | null;
  used: number;
  source: string | null;
}
interface LibRow {
  key: string;
  kind: string;
  inProject: boolean;
}

describe('AI scénář: typy úprav povrchů', () => {
  it('rozhodnuti-prvky-stavby / 9: knihovna, nový obklad na půl pod 45°, kazetový podhled, smazání s náhradou', () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    const lib = c.ai.call<LibRow[]>('coveringType.library');
    expect(lib.filter((l) => l.kind === 'ceiling').map((l) => l.key)).toContain('cov-ceiling-grid-600');
    expect(lib.every((l) => l.inProject)).toBe(true);
    const types = () => c.ai.call<TypeRow[]>('coveringType.list');
    const grid = must(types().find((t) => t.source === 'cov-ceiling-grid-600'));
    expect(grid.tile?.width).toBe(600);

    const [tile] = c.ai.call<string[]>('coveringType.create', {
      name: 'Obklad metro',
      kind: 'tiling',
      tile: { width: 200, height: 100, joint: 2, bond: 'half', rotation: 45 },
    });
    c.ai.call('coveringType.update', { typeId: tile, name: 'Obklad metro bílý' });
    c.ai.call('covering.setZones', { roomId, zones: [{ typeId: tile, top: null }] });
    c.ai.call('covering.assign', { roomId, place: 'ceiling', typeId: grid.id });
    const metro = must(types().find((t) => t.id === tile));
    expect([metro.name, metro.used, metro.tile?.bond, metro.tile?.rotation]).toEqual([
      'Obklad metro bílý',
      1,
      'half',
      45,
    ]);

    c.ai.call('coveringType.delete', { typeId: 'cov-skim-grey' });
    const [skim] = c.ai.call<string[]>('coveringType.load', { key: 'cov-skim-grey' });
    expect(must(types().find((t) => t.id === skim)).kind).toBe('skim');
    const r = c.ai.raw('coveringType.delete', { typeId: tile });
    expect(r.ok).toBe(false);
    c.ai.call('coveringType.delete', { typeId: tile, replacementId: 'cov-tiling-300x600' });
    expect(must(types().find((t) => t.id === 'cov-tiling-300x600')).used).toBe(1);
  });
});
