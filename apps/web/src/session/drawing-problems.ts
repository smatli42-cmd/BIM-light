// Co v kresbách otevřených oken chybí (nález ze skutečného projektu, vydání 5 / 6a): prvek, jehož kresba spadla, se jen
// přeskočí, a spadne-li celý řez, okno zůstane prázdné. Čte to Kontrola celého modelu i app_state. Kresby jsou
// z mezipaměti oken; všechny kresby projektu projde dotaz drawing.skipped (trvá i desítky sekund).
import { kindName, type Id, type SkippedItem } from '@bim-light/core';
import { sectionDrawing, viewDrawing } from '../render/drawings.ts';
import { windowSection } from './section-windows.ts';
import type { Session } from './session.ts';

export interface DrawingProblem {
  /** Název pohledu nebo řezu. */
  readonly drawing: string;
  /** Přeskočený prvek; null = kresba spadla celá. */
  readonly item: SkippedItem | null;
  readonly reason: string;
}

function windowProblems(s: Session, i: number, viewId: Id): DrawingProblem[] {
  const section = windowSection(s, i);
  const target = section ?? s.model.views[viewId];
  if (!target) return [];
  try {
    const d = section ? sectionDrawing(s, s.model, section.id) : viewDrawing(s, s.model, viewId);
    return (d.skipped ?? []).map((item) => ({ drawing: target.name, item, reason: item.reason }));
  } catch (e) {
    return [{ drawing: target.name, item: null, reason: e instanceof Error ? e.message : String(e) }];
  }
}

/** Nevykreslené prvky a kresby v otevřených oknech. */
export const drawingProblems = (s: Session): DrawingProblem[] =>
  s.windows.flatMap((w, i) => windowProblems(s, i, w.viewId));

/** „Řez A: nevykreslilo se – Stěna (důvod)“. */
export const problemText = (p: DrawingProblem): string =>
  p.item
    ? `${p.drawing}: nevykreslilo se – ${kindName(p.item.kind)[0]}${p.item.id ? '' : ', celý druh'} (${p.reason})`
    : `${p.drawing}: kresba se nevykreslila celá (${p.reason})`;
