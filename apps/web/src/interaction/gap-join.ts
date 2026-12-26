// Sedák nebo opěrák do mezery mezi skříněmi, které nejsou v jedné sestavě: program nabídne skříně spojit a pak věc vloží
// (jako pracovní deska – „Seskupit a upravit v editoru“). Spojení i vložení je jeden krok Zpět.
import type { Id } from '@bim-light/core';
import { openAssemblyEditor } from '../session/assembly-editor.ts';
import { joinGap, pickSoft } from '../session/assembly-soft.ts';
import { patchPlaceState, placeStateOf, setPlaceTool } from '../session/item-place-tool.ts';
import type { Session } from '../session/session.ts';
import { writeAt } from './item-placer.ts';

/** Zavře nabídku spojení; nástroj zůstane v ruce. */
export function dismissJoin(s: Session, id: Id): boolean {
  if (!placeStateOf(id)?.join) return false;
  patchPlaceState(s, id, { join: null });
  s.changed();
  return true;
}

/** Spojí skříně, vloží věc a otevře editor jejich sestavy s vybranou věcí. */
export function acceptJoin(s: Session, id: Id): boolean {
  const gap = placeStateOf(id)?.join;
  if (!gap) return false;
  const mark = s.editor.mark();
  const a = joinGap(s, gap.cabinets);
  const made = a && writeAt(s, id, { spot: null, gap, tol: 0 });
  const it = made ? s.model.items[made] : undefined;
  if (!a || !it) {
    s.editor.rollback(mark);
    s.changed();
    return true;
  }
  s.editor.squash(mark, 'Spojit kusy a vložit čalounění');
  setPlaceTool(s, id, null);
  openAssemblyEditor(s, a.id);
  const now = s.model.furnitureAssemblies[a.id];
  if (now) pickSoft(s, now, it);
  return true;
}
