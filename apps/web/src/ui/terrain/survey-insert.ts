// Vložení zaměření do projektu (navrh-teren T1c): nový terén, nebo podklad k dosavadnímu; vždy jeden krok Zpět.
import { isPlaced, isSurvey, surveyData } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { selectTerrain } from '../../session/terrain-ui.ts';
import { open3D } from '../../view3d/state.ts';
import { closeWizard } from './open.ts';
import type { SurveyWork } from './survey-work.ts';
import { dataParams } from './wizard-data.ts';

type Step = readonly [command: string, params: Record<string, unknown>];

/** Příkazy, které průvodce spustí; bez použitelného terénu null. */
export function surveySteps(w: SurveyWork): Step[] | null {
  const { result, file, model, old, ring, blend, maxEdge, shiftZ } = w;
  if (!result || !file || !w.terrain) return null;
  const survey = {
    ...surveyData(result, file.name),
    edges: result.edges,
    fetched: w.today,
    ...(shiftZ && { shiftZ }),
  };
  const around = w.ready && dataParams(w.ready, w.today);
  if (!model.site?.terrain)
    return [
      ['terrain.create', { ...around, survey, georef: w.georef, blend, maxEdge }],
      ...(ring ? [['terrain.setSurveyBoundary', { ring }] as const] : []),
    ];
  const g = model.project.georef;
  const moved = !isPlaced(g) || g.elevationBpv !== w.zero;
  // Nové body mohou ležet mimo dosavadní hranici: nejdřív pryč s ní, nová se nastaví nakonec.
  const reset = !!model.site.terrain.surveyBoundary && model.site.terrain.sources.some(isSurvey);
  return [
    ...(moved ? [['project.setGeoreference', { ...w.georef }] as const] : []),
    ...(around ? [['terrain.addSource', around] as const] : []),
    ...(reset ? [['terrain.setSurveyBoundary', { ring: null }] as const] : []),
    old ? ['terrain.replaceSource', { sourceId: old.id, survey }] : ['terrain.addSource', { survey }],
    ['terrain.setSurveyBoundary', { ring, blend, maxEdge }],
  ];
}

export function insertSurvey(s: Session, w: SurveyWork): boolean {
  const steps = surveySteps(w);
  if (!steps) return false;
  const mark = s.editor.mark();
  if (!steps.every(([name, params]) => s.run(name, params).ok)) {
    s.editor.rollback(mark);
    return false;
  }
  if (steps.length > 1) s.editor.squash(mark, w.old ? 'Načíst zaměření znovu' : 'Vložit zaměření');
  closeWizard(s);
  selectTerrain(s);
  open3D(s, true);
  return true;
}
