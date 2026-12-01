// AI scénář (pokyn uživatele 2026-12-01): strop podkroví napojený na sedlovou střechu jen JSON voláními –
// typ stropu, slab.create, slab.joinRoof, dotaz slab.roofJoins, výkaz a zrušení napojení.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface TypeRow {
  id: string;
  name: string;
  mark: string;
  slabFunction?: string;
}
interface JoinRow {
  slabId: string;
  roofId: string;
  valid: boolean;
  planes: { plane: number; zoneZ: number }[];
  sharedLayers: string[];
  roofLayersAbove: string[];
  bottomExtent: { minY: number; maxY: number } | null;
}

describe('AI scénář: strop podkroví napojený na střechu (pokyn uživatele 2026-12-01)', () => {
  it('pokyn uživatele 2026-12-01 / strop-strecha: napojit, přečíst zóny a vrstvy, zrušit', () => {
    const c = start();
    const roofType = must(c.ai.call<TypeRow[]>('roofType.list').find((t) => t.mark === 'R1'));
    const ceiling = must(c.ai.call<TypeRow[]>('slabType.list').find((t) => t.slabFunction === 'ceiling'));
    const [roofId] = c.ai.call<string[]>('roof.create', {
      storeyId: c.storeyId,
      typeId: roofType.id,
      rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
      shape: 'gable',
      slope: 45,
      refOffset: 3000,
    });
    const [slabId] = c.ai.call<string[]>('slab.create', {
      storeyId: c.storeyId,
      typeId: ceiling.id,
      rect: { a: { x: 0, y: 3000 }, b: { x: 10000, y: 5000 } },
      topOffset: 5200,
    });
    expect(c.ai.raw('slab.joinRoof', { slabId, roofId, planes: [7] }).ok).toBe(false);
    c.ai.call('slab.joinRoof', { slabId, roofId });
    const [row] = c.ai.call<JoinRow[]>('slab.roofJoins', { slabId });
    expect(row?.valid).toBe(true);
    expect(row?.planes).toEqual([
      { plane: 0, zoneZ: 5200 },
      { plane: 2, zoneZ: 5200 },
    ]);
    expect(row?.sharedLayers).toEqual(['Sádrokarton', 'Parozábrana', 'Krokve s tepelnou izolací']);
    expect(row?.roofLayersAbove).toEqual(['Pojistná hydroizolace', 'Dřevo', 'Dřevo', 'Krytina pálená']);
    // Strop se prodloužil ke střeše (nakreslený 3000–5000, spodní líc 2006–5994).
    expect(row?.bottomExtent?.minY).toBeCloseTo(2005.8, 0);
    expect(row?.bottomExtent?.maxY).toBeCloseTo(5994.2, 0);
    c.ai.call('slab.unjoinRoof', { slabIds: [slabId] });
    expect(c.ai.call<JoinRow[]>('slab.roofJoins')).toHaveLength(0);
  });
});
