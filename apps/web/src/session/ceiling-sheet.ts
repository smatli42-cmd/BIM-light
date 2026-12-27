// Výkres podhledů z rozhraní (P6): jeden klik v pohledu na strop založí list příkazem ceiling.createSheet a otevře ho;
// další klik otevře tentýž list.
import type { Sheet } from '@bim-light/core';
import { flag } from '../flags.ts';
import { is3DFocused } from '../view3d/state.ts';
import { openSheet } from './section-windows.ts';
import type { Session } from './session.ts';
import { currentTab } from './tabs.ts';

/** List, který z pohledu v okně už vznikl. */
export const ceilingSheetOf = (s: Session): Sheet | undefined =>
  s.model.sheets[s.view.ceilingSheet?.sheetId ?? ''];

/** Pracuje se v pohledu na strop, ve kterém podhled je? */
export function canMakeCeilingSheet(s: Session): boolean {
  const w = s.windows[s.active];
  return (
    flag('podhledy-vykres') &&
    !!w &&
    !is3DFocused(s) &&
    currentTab(s, w).kind === 'plan' &&
    s.view.kind === 'ceiling' &&
    Object.values(s.model.ceilings).some((c) => c.storeyId === s.view.storeyId)
  );
}

export function openCeilingSheet(s: Session): void {
  const have = ceilingSheetOf(s);
  if (have) return openSheet(s, have.id);
  const r = s.run('ceiling.createSheet', { viewId: s.view.id });
  const id = r.ok && r.created[0];
  if (id) openSheet(s, id);
}
