// Terén, jaký bude po vložení rozdělaného zaměření (SurveyWork): body a hrany souboru k tomu, co projekt už má.
// Rozdělané zaměření má prázdné označení, jeho hrany na něj odkazují.
import { isSurvey, type PointSource, type SurveyResult, type Terrain } from '@bim-light/core';
import type { SurveyWork } from './survey-work.ts';

export function drafted(w: SurveyWork, result: SurveyResult): Terrain | null {
  if (result.points.filter((p) => !p.state && p.z !== null).length < 3) return null;
  const { shiftZ, blend, maxEdge, ring } = w;
  const now = w.model.site?.terrain;
  const others = now?.sources.filter((x) => isSurvey(x) && x.id !== w.old?.id) ?? [];
  const survey: PointSource = {
    id: '',
    kind: 'points',
    origin: 'other',
    fetched: w.today,
    file: w.file?.name ?? '',
    points: result.points,
    reading: result.reading,
    ...(shiftZ && { shiftZ }),
  };
  const breaklines = [
    ...(now?.breaklines ?? []).filter((l) => !w.old || l.sourceId !== w.old.id),
    ...result.edges.map((l) => ({ ...l, sourceId: '' })),
  ];
  return {
    id: '',
    status: 'existing',
    sources: [...w.grids, ...others, survey],
    blend,
    maxEdge,
    ...(ring && { surveyBoundary: ring }),
    ...(breaklines.length && { breaklines }),
  };
}
