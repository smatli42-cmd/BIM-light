// AI scénář: trasování (připomínka uživatele 2026-12-01) – jen JSON voláními nástrojů: AI zjistí, co je odkaz
// aktivního podlaží, přichytí bod k rohu stěny spodního podlaží a nakreslí z něj stěnu na aktivním podlaží.
import { describe, expect, it } from 'vitest';
import { must, start, type WallRow } from './scenario-helpers.ts';

interface Snap {
  x: number;
  y: number;
  label: string | null;
  traced: boolean;
  snapped: boolean;
}

describe('AI scénář: trasování podlaží', () => {
  it('trasování 1–3: odkaz Níž, přichycení k rohu odkazu, stěna na aktivním podlaží bez napojení dolů', () => {
    const c = start();
    const [pp] = c.ai.call<string[]>('storey.insert', { storeyId: c.storeyId, where: 'below' });
    c.ai.call('wall.chain', {
      storeyId: pp,
      typeId: c.typeId,
      points: [
        { x: 0, y: 0 },
        { x: 5000, y: 0 },
        { x: 5000, y: 4000 },
      ],
    });
    const ref = c.ai.call<{ storeyId: string | null; name: string; walls: number }>('trace.reference', {
      storeyId: c.storeyId,
    });
    expect(ref).toMatchObject({ storeyId: pp, name: '1.PP', walls: 2 });
    expect(
      c.ai.call<{ storeyId: null }>('trace.reference', { storeyId: c.storeyId, ref: 'above' }).storeyId,
    ).toBeNull();
    const own = c.ai.call<Snap>('plan.snapPoint', { storeyId: c.storeyId, point: { x: 4990, y: 10 } });
    expect(own.snapped).toBe(false);
    const hit = c.ai.call<Snap>('plan.snapPoint', {
      storeyId: c.storeyId,
      point: { x: 4990, y: 10 },
      traceStoreyId: must(ref.storeyId ?? undefined),
    });
    expect(hit).toMatchObject({ traced: true, snapped: true });
    expect(hit.label).toMatch(/· odkaz$/);
    const [w] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: { x: hit.x, y: hit.y }, end: { x: hit.x, y: hit.y + 3000 } },
    });
    const rows = c.ai.call<(WallRow & { storeyId: string })[]>('wall.list', { storeyId: c.storeyId });
    const row = must(rows.find((r) => r.id === w));
    expect(row.connections).toEqual([]);
  });
});
