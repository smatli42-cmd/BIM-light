import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/check.ts';
import { beamProject } from '../testing/beam-fixture.ts';

describe('revize 41-1 (nález kontroly celistvosti): zakončení trámu ke smazanému prvku', () => {
  it('revize 41-1: smazaný trám zruší zakončení „k prvku“ u trámů, které k němu byly oříznuté', () => {
    const { ed, beam, get, run } = beamProject();
    const purlin = beam({
      role: 'purlin',
      start: { x: -2000, y: 0, z: 2800 },
      end: { x: 2000, y: 0, z: 2800 },
    });
    const post = beam({ role: 'post', start: { x: 0, y: 0, z: 0 }, end: { x: 0, y: 0, z: 2700 } });
    run('beam.update', { beamIds: [post], endCut: { kind: 'element', elementId: purlin } });
    run('beam.update', { beamIds: [post], startCut: { kind: 'vertical' } });
    expect(get(post).endCut).toEqual({ kind: 'element', elementId: purlin });
    run('selection.delete', { beamIds: [purlin] });
    // Geometrie se nemění: chybějící cíl se už dřív počítal jako kolmý řez; teď to říkají i data.
    expect(get(post).endCut).toBeUndefined();
    expect(get(post).startCut).toEqual({ kind: 'vertical' });
    expect(checkIntegrity(ed.model)).toEqual([]);
  });

  it('revize 41-1: smazaná střecha zruší zakončení „podle střechy“ u ručního trámu', () => {
    const { ed, beam, get, run, storeyId } = beamProject();
    const typeId = Object.keys(ed.model.roofTypes)[0] as string;
    const rect = { a: { x: 0, y: 0 }, b: { x: 8000, y: 6000 } };
    const [roofId] = run('roof.create', { storeyId, typeId, rect, shape: 'gable', slope: 40 });
    const rafter = beam({
      role: 'rafter',
      start: { x: 4000, y: 0, z: 3000 },
      end: { x: 4000, y: 3000, z: 5500 },
    });
    run('beam.update', {
      beamIds: [rafter],
      startCut: { kind: 'roof', roofId },
      endCut: { kind: 'roofPlane', roofId },
    });
    run('selection.delete', { roofIds: [roofId] });
    expect([get(rafter).startCut, get(rafter).endCut]).toEqual([undefined, undefined]);
    expect(checkIntegrity(ed.model)).toEqual([]);
  });
});
