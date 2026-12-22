import { describe, expect, it } from 'vitest';
import { beamOffStorey } from '../beam/storey-check.ts';
import { BEAM_ROLES, type Beam } from '../beam/types.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample, type Sample } from './index.ts';

const P = 'maketa panelu trámů / ukázka panel-tramu';

describe(P, () => {
  const m = buildSample(findSample('panel-tramu') as Sample, sequentialIds());
  const beams = Object.values(m.elements).filter((e): e is Beam => e.category === 'beam');

  it(`${P}: obsahuje všech 12 prvků krovu`, () => {
    const roles = new Set(beams.map((b) => b.role));
    expect(BEAM_ROLES.filter((r) => !roles.has(r))).toEqual([]);
  });

  it(`${P}: jeden trám upravený ručně (zamčený) a jeden mimo podlaží`, () => {
    expect(beams.filter((b) => b.generator?.locked).map((b) => b.role)).toEqual(['brace']);
    expect(beams.filter((b) => beamOffStorey(m, b))).toHaveLength(1);
    // Kleštiny s uloženou výškou – sekce Kleštiny panelu.
    expect(beams.filter((b) => b.role === 'collar' && b.place?.kind === 'collar')).toHaveLength(2);
  });
});
