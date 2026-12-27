// Klik rovnou na desku (docs/maketa-menu-nabytku.md 3.5 a 3.6, etapa 3): v ruce je úkon – vzor čalounění, doplněk,
// výřez nebo podpěra. Místo pod kurzorem dodají tytéž plochy jako u panelu, plán počítá jádro (planBoardJob) a klik
// spustí přesně jeho příkaz; výsledek se vybere a otevře v Nastavit.
import { FITTING_PREFIX, planBoardJob, type BoardJob, type Id, type JobPlan } from '@bim-light/core';
import { pickBoard } from '../session/cabinet-board.ts';
import { openMenuPage } from '../session/cabinet-menu.ts';
import { placeStateOf, setPlaceTool } from '../session/item-place-tool.ts';
import type { Session } from '../session/session.ts';
import { typedNumber } from './item-placer.ts';

/** Co by klik udělal; null = pod kurzorem není deska téhle skříně. */
export function boardPlan(s: Session, id: Id): JobPlan | null {
  const st = placeStateOf(id);
  const c = s.model.cabinets[id];
  if (!c || !st?.t.job || !st.at?.spot) return null;
  return planBoardJob(s.model, c, st.t.job, st.at.spot, {
    ...{ tol: st.at.tol, pick: st.pick },
    ...{ left: typedNumber(st.typed.left), top: typedNumber(st.typed.top) },
  });
}

/** Spustí příkaz úkonu a vybere, co z něj vzniklo: kování, dílec, nebo desku s novým výřezem. */
export function runBoardJob(
  s: Session,
  id: Id,
  job: BoardJob,
  p: Pick<JobPlan, 'command' | 'boardId'>,
): boolean {
  const had = new Set(s.model.cabinets[id]?.fittings?.map((f) => f.id));
  const r = s.run(p.command.name, p.command.params);
  const c = s.model.cabinets[id];
  if (!r.ok || !c) return false;
  setPlaceTool(s, id, null);
  if (job.kind === 'cutout') pickBoard(s, id, p.boardId);
  else if (job.kind === 'support' || job.kind === 'accessory') pickBoard(s, id, r.created[0] ?? null);
  else {
    const own = (job.kind === 'fitting' || job.kind === 'graphic') && job.moving;
    const made = own || c.fittings?.find((f) => !had.has(f.id))?.id;
    if (made) pickBoard(s, id, FITTING_PREFIX + made);
  }
  openMenuPage(s, c, job.kind === 'cutout' ? 'vyrezy' : null, 'nastavit');
  return true;
}

/** Klik nebo Enter s úkonem v ruce; vždycky ho převezme. */
export function boardClick(s: Session, id: Id): boolean {
  const job = placeStateOf(id)?.t.job;
  const p = job && boardPlan(s, id);
  if (!job || !p) s.toast('Tady žádná deska není. Ukažte na desku skříně.', 'bad');
  else if (p.problem) s.toast(p.problem, 'bad');
  else runBoardJob(s, id, job, p);
  return true;
}
