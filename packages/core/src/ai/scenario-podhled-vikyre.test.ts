// AI scénář – rovný podhled vikýře (docs/navrh-podkrovi-detaily.md 4): AI ho u vikýře zapne, přečte hloubku a čelo, na
// odmítnutí zvolí nejvyšší možnou výšku a posune vikýř i s podhledem.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-podkrovi-detaily 4';
interface Row {
  parts: Record<string, string>;
  ceiling: { on: boolean; clearHeight: number; max: number; depth: number; face: number; warning: unknown };
}

describe(`AI scénář: ${P}`, () => {
  it(`${P}: rovný podhled 2 500, nejvyšší možná výška z hlášky, posun vikýře`, () => {
    const c = start();
    const typeId = must(
      c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'),
    ).id;
    const [roofId] = c.ai.call<string[]>('roof.create', {
      ...{ storeyId: c.storeyId, typeId, shape: 'gable', slope: 35, refOffset: 1200 },
      rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 10000 } },
    });
    const [dormerId] = c.ai.call<string[]>('dormer.create', {
      ...{ roofId, edge: 0, along: 6000, front: 'facade', eaveDistance: 0, width: 3400, frontHeight: 2700 },
      ...{ roofTo: 'slope', slope: 6, overhangFront: 450, window: false },
    });
    const row = () => must(c.ai.call<Row[]>('dormer.list', { dormerId })[0]);
    expect(row().ceiling).toMatchObject({ on: false, max: 2700 });
    c.ai.call('dormer.update', { dormerId, flatCeiling: true });
    expect(row().ceiling).toMatchObject({
      on: true,
      clearHeight: 2500,
      depth: 1851,
      face: 161,
      warning: null,
    });
    const ceilingId = must(row().parts['ceiling']);
    expect(JSON.stringify(c.ai.raw('dormer.update', { dormerId, clearHeight: 2750 }))).toContain('2 700');
    c.ai.call('dormer.update', { dormerId, clearHeight: 2700 });
    expect(row().ceiling.face).toBe(0);
    c.ai.call('dormer.update', { dormerId, along: 6600 });
    expect(row().parts['ceiling']).toBe(ceilingId);
  });
});
