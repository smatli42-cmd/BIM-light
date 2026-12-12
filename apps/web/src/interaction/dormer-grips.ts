// Úchyty vybraného vikýře v půdorysu; vyčleněno z hits.ts (velikost souboru, základ 33).
import { dormerOf } from '@bim-light/core';
import { dormerGeo, dormerGripPoints } from './tools/select/dormer-modes.ts';
import type { Session } from '../session/session.ts';
import type { SlabGripView } from './hits.ts';

/** Úchyty vikýře, když je vybraný právě jeden díl vikýře (stěna nebo střecha). */
export function selectedDormerGrips(s: Session): SlabGripView[] | null {
  const id = s.selection.single ?? s.selection.singleRoof;
  const d = id ? dormerOf(s.model, id) : undefined;
  const g = d && dormerGeo(s.model, d);
  if (!d || !g) return null;
  return dormerGripPoints(g).map((q, index) => ({
    kind: 'dormer' as const,
    id: d.id,
    index,
    end: 'mid' as const,
    at: s.viewport.toScreen(q),
  }));
}
