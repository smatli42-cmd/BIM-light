// Revize 2026-12-24, schodiště: opravy, které mění kresbu (docs/revize/2026-12-24-schodiste-zaklady-situace.md).
import { describe, expect, it } from 'vitest';
import { house } from './test-house.ts';

interface Part {
  kind: string;
  volume: number;
  risers?: number;
}
type House = ReturnType<typeof house>;
const partsOf = (e: House, stairId: string) => e.call<{ parts: Part[] }>('stair.parts', { stairId }).parts;
const volumeOf = (e: House, id: string, kind: string) =>
  partsOf(e, id)
    .filter((p) => p.kind === kind)
    .reduce((a, p) => a + p.volume, 0);

describe('revize 2026-12-24 (RS-20): monolit se zabíhavými stupni', () => {
  it.each(['L-winders', 'U-winders'])('%s: zrcadlené schodiště má stejný objem betonu', (shape) => {
    const vol = (turn: string) => {
      const e = house();
      const id = e.preset(shape, { turn });
      e.call('stair.setAssembly', { stairId: id, from: 'zb-deska' });
      return volumeOf(e, id, 'body');
    };
    expect(vol('left')).toBeCloseTo(vol('right'), 2);
  });
});

describe('revize 2026-12-24 (RS-19): podstupnice', () => {
  it.each(['L-winders', 'curved'])('%s: podstupnic je tolik, kolik výšek (Rozhodl Code 99)', (shape) => {
    const e = house();
    const id = e.preset(shape);
    e.call('stair.setAssembly', { stairId: id, from: 'zb-deska-obklad' });
    expect(partsOf(e, id).find((p) => p.kind === 'riser')?.risers).toBe(e.geo(id).steps.risers);
  });
});
