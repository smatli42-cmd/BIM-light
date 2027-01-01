// AI scénář – dutý bedněný okap vikýře a typu střechy (docs/navrh-podkrovi-detaily.md 3): AI vikýř založí, okap zapne,
// přečte spodek podhledu, na odmítnutí zvolí nejmenší výšku a hlavní okap nastaví v typu stejně.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-podkrovi-detaily 3';
interface Row {
  id: string;
  eave: { top: number; bottom: number; min: number; warning: string | null } | null;
}

describe(`AI scénář: ${P}`, () => {
  it(`${P}: okap vikýře dutý, čelo 350, nejmenší výška z hlášky, stejný okap v typu střechy`, () => {
    const c = start();
    const typeId = must(
      c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'),
    ).id;
    const [roofId] = c.ai.call<string[]>('roof.create', {
      ...{ storeyId: c.storeyId, typeId, shape: 'gable', slope: 35, refOffset: 1000 },
      rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 10000 } },
    });
    const [dormerId] = c.ai.call<string[]>('dormer.create', {
      ...{ roofId, edge: 0, along: 6000, front: 'facade', eaveDistance: 0, width: 3400, frontHeight: 2700 },
      ...{ roofTo: 'slope', slope: 6, overhangFront: 450, window: false },
    });
    const eave = () => must(c.ai.call<Row[]>('dormer.list', { dormerId })[0]).eave;
    expect(eave()).toBeNull();
    c.ai.call('dormer.update', { dormerId, eave: 'hollow' });
    expect(eave()).toEqual({ top: 2933, bottom: 2633, min: 247, warning: null });
    c.ai.call('dormer.update', { dormerId, eaveHeight: 350 });
    expect(eave()?.bottom).toBe(2583);
    expect(JSON.stringify(c.ai.raw('dormer.update', { dormerId, eaveHeight: 100 }))).toContain('247');
    c.ai.call('dormer.update', { dormerId, eaveHeight: 247 });
    c.ai.call('roofType.setOverhang', { typeId, eave: { placement: 'hollow', height: 400 } });
    const over = c.ai.call<{ eave: unknown; soffits: { kind: string }[] }>('roof.overhang', { roofId });
    expect(over.eave).toMatchObject({ placement: 'hollow', height: 400, thickness: 20 });
    expect(over.soffits.some((s) => s.kind === 'eave')).toBe(true);
  });
});
