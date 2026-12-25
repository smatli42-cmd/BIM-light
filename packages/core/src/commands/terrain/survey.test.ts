// Příkazy zaměření: nálezy kontroly rozdílu T1c (nesmyslná výška, hranice po odebrání) na ukázce teren-zamereni.
import { expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import type { PointSource } from '../../terrain/survey-types.ts';
import { surveysOf } from '../../terrain/survey/points.ts';
import { terrainRemoveSource } from './all.ts';
import { terrainAcceptPoints, terrainExcludePoints, terrainSetSurveyBoundary } from './survey.ts';

const newId = sequentialIds();
const ctx = { newId } as never;
const model = () => buildSample(findSample('teren-zamereni')!, sequentialIds());
const survey = (m: Model) => surveysOf(m.site!.terrain!)[0]!;

it('kontrola rozdílu T1c / potvrdit ani vrátit nejde bod s výškou, se kterou by se projekt neotevřel', () => {
  const m = model();
  const at = survey(m).points.findIndex((p) => p.issue === 'orphan');
  const points = survey(m).points.map((p, i) => (i === at ? { ...p, z: 32.5 } : p));
  const low: PointSource = { ...survey(m), points };
  const t = m.site!.terrain!;
  const bad: Model = {
    ...m,
    site: { ...m.site!, terrain: { ...t, sources: t.sources.map((s) => (s.id === low.id ? low : s)) } },
  };
  expect(() => terrainAcceptPoints.run(bad, { points: [at] }, ctx)).toThrow(/50 a 1700/);
  // Vyřadit ho jde vždy.
  expect(survey(terrainExcludePoints.run(bad, { points: [at] }, ctx).model).points[at]!.state).toBe(
    'excluded',
  );
});

it('kontrola rozdílu T1c / s posledním zaměřením zmizí i jeho vlastní hranice', () => {
  const m = model();
  const used = survey(m).points.filter((p) => !p.state);
  const [a, b, c] = [used[0]!, used[8]!, used[40]!];
  const ring = [a, b, c].map((p) => [p.e, p.n] as const);
  const own = terrainSetSurveyBoundary.run(m, { ring: [...ring] }, ctx).model;
  expect(own.site!.terrain!.surveyBoundary).toHaveLength(3);
  const bare = terrainRemoveSource.run(own, { sourceId: survey(own).id }, ctx).model;
  expect(bare.site!.terrain!.surveyBoundary).toBeUndefined();
});
