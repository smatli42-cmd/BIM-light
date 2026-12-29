// Meze, které kvůli neznámému slovu ve schématu nic nehlídalo (kontrola panelu 2026-12-29).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from './index.ts';
import { validate } from './schema.ts';

const registry = createCoreRegistry();
const check = (name: string, params: unknown) => validate(registry.get(name)?.params ?? {}, params);

describe('základ 15 / kontrola panelu: meze parametrů', () => {
  it('předstěna nemá nulovou ani zápornou výšku; null = ke stropu', () => {
    for (const height of [0, -5]) expect(check('wallFront.update', { wallId: 'w', height })).toHaveLength(1);
    for (const height of [1200, null]) expect(check('wallFront.update', { wallId: 'w', height })).toEqual([]);
  });

  it('typ vpusti má název a vpusť jde nechat bez typu', () => {
    expect(check('drainType.update', { typeId: 't', name: ' ' })).toEqual(['params.name: nesmí být prázdné']);
    expect(check('drain.update', { drainIds: ['d'], typeId: null })).toEqual([]);
    expect(check('drain.update', { drainIds: ['d'], typeId: 5 })).toHaveLength(1);
  });

  it('schodiště: překlep v počtu výšek (777) se odmítne, jinak by kontrola schodiště počítala minuty', () => {
    const risers = (n: number) =>
      check('stair.setDivision', { stairId: 's', flightRisers: [{ flight: 1, risers: n }] });
    expect(risers(777)).toHaveLength(1);
    expect(risers(18)).toEqual([]);
    expect(check('stair.setDivision', { stairId: 's', risers: 777 })).toHaveLength(1);
  });
});
