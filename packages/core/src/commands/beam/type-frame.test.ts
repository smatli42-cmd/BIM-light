// Náhrada typu trámu, který drží krov a sloupek schodiště (maketa-editor-typu-ostatni, část 1).
import { describe, expect, it } from 'vitest';
import { allBeams } from '../../beam/queries.ts';
import { beamTypeHolders } from '../../beam/type-holders.ts';
import { checkIntegrity } from '../../integrity/check.ts';
import { beamProject } from '../../testing/beam-fixture.ts';

const slope = { kind: 'slope', slope: 40, overhang: 600 };
const gable = { kind: 'gable', slope: 40, overhang: 400 };

function framed(preset?: string) {
  const f = beamProject();
  const typeId = Object.keys(f.ed.model.roofTypes)[0];
  const [roofId = ''] = f.run('roof.create', {
    storeyId: f.storeyId,
    ...(typeId && { typeId }),
    rect: { a: { x: 0, y: 0 }, b: { x: 12000, y: 9000 } },
    edges: [slope, gable, slope, gable],
    refOffset: 1200,
  });
  const [frameId = ''] = f.run('roofFrame.create', { roofId, ...(preset && { preset }) });
  const frame = () => f.ed.model.roofFrames[frameId]!;
  return { ...f, frame };
}

describe('typ trámu v krovu', () => {
  it('maketa-editor-typu-ostatni / 1: náhrada přejde i do nastavení krovu a krov zůstane odemčený', () => {
    const f = framed();
    const from = f.frame().settings.rafterTypeId;
    expect(beamTypeHolders(f.ed.model, from).frames).toHaveLength(1);
    f.run('beamType.delete', { typeId: from, replacementId: 'beam-type-180x240' });
    expect(f.frame().settings.rafterTypeId).toBe('beam-type-180x240');
    const rafters = allBeams(f.ed.model).filter((b) => b.role === 'rafter');
    expect(new Set(rafters.map((b) => b.typeId))).toEqual(new Set(['beam-type-180x240']));
    expect(rafters.some((b) => b.generator?.locked)).toBe(false);
    expect(checkIntegrity(f.ed.model)).toEqual([]);
  });

  it('maketa-editor-typu-ostatni / 1: po náhradě výchozího průřezu pásků nezůstane odkaz na smazaný typ', () => {
    const f = framed('standing2');
    const braces = () => allBeams(f.ed.model).filter((b) => b.role === 'brace');
    const from = braces()[0]?.typeId ?? '';
    f.run('beamType.delete', { typeId: from, replacementId: 'beam-type-80x180' });
    expect(new Set(braces().map((b) => b.typeId))).toEqual(new Set(['beam-type-80x180']));
    f.run('beamType.purgeUnused', {});
    expect(checkIntegrity(f.ed.model)).toEqual([]);
  });

  it('maketa-editor-typu-ostatni / 1: krov jde založit i po vyčištění typů', () => {
    const f = beamProject();
    f.run('beamType.purgeUnused', {});
    const typeId = Object.keys(f.ed.model.roofTypes)[0];
    const [roofId = ''] = f.run('roof.create', {
      storeyId: f.storeyId,
      ...(typeId && { typeId }),
      rect: { a: { x: 0, y: 0 }, b: { x: 8000, y: 7000 } },
    });
    f.run('roofFrame.create', { roofId, preset: 'standing2' });
    expect(checkIntegrity(f.ed.model)).toEqual([]);
  });
});
