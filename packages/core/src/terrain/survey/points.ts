// Body zaměření, které tvoří terén, a jejich výška po posunu celého souboru.
import type { JtskBox, Terrain, TerrainSource } from '../types.ts';
import type { PointSource, SurveyPoint } from '../survey-types.ts';

export const isSurvey = (s: TerrainSource): s is PointSource => s.kind === 'points';
export const surveysOf = (t: Terrain): PointSource[] => t.sources.filter(isSurvey);

/** Nejvíc bodů zaměření v projektu (navrh-teren kap. 5). */
export const MAX_SURVEY_POINTS = 40_000;

/** Je bod v terénu? */
export const isUsed = (p: SurveyPoint): p is SurveyPoint & { readonly z: number } => !p.state && p.z !== null;

/** Výška bodu v Bpv po posunu souboru. */
export const heightOf = (s: Pick<PointSource, 'shiftZ'>, z: number) => z + (s.shiftZ ?? 0);

/** Rozsah bodů, které tvoří terén; bez nich všech. */
export function surveyBox(s: Pick<PointSource, 'points'>): JtskBox {
  const used = s.points.filter(isUsed);
  const list = used.length ? used : s.points;
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of list) {
    b.x0 = Math.min(b.x0, p.e);
    b.x1 = Math.max(b.x1, p.e);
    b.y0 = Math.min(b.y0, p.n);
    b.y1 = Math.max(b.y1, p.n);
  }
  return b;
}
