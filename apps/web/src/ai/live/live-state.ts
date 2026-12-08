// Stav programu pro AI (nástroj app_state, navrh-most-nazivo část 3, M1): projekt, aktivní pohled, okna,
// výběr, nástroj, kroky Zpět a dávka. Jen čte; počty prvků bere z dotazu project.summary (žádný ruční výčet
// druhů). Chyby konzole a snímek plátna jsou až M2.
import type { LiveAppState } from '@bim-light/core';
import { isDirty, projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { view3d } from '../../view3d/state.ts';
import { aiState } from '../ai-state.ts';

const UNDO_SHOWN = 10;

function viewOf(s: Session): LiveAppState['view'] {
  const v = s.model.views[s.viewId];
  if (!v) return null;
  const storey = s.model.storeys[v.storeyId];
  return {
    id: v.id,
    name: v.name,
    storey: storey ? { id: storey.id, name: storey.name } : null,
    style: s.model.display.styles[v.styleId]?.name ?? null,
    scale: v.scale,
    mode: view3d(s).open ? '3d' : '2d',
  };
}

export function liveAppState(s: Session, batch: string | null): LiveAppState {
  const summary = s.editor.query('project.summary', {});
  const counts = summary.ok ? (summary.data as { counts: Record<string, number> }).counts : {};
  const selection = Object.fromEntries(Object.entries(s.selection.byKind()).filter(([, ids]) => ids.length));
  return {
    project: {
      name: s.model.project.name,
      fileName: projectState(s).fileName ?? null,
      unsaved: isDirty(s),
      schemaVersion: s.model.schemaVersion,
    },
    view: viewOf(s),
    windows: s.windows.map((w, i) => ({
      viewId: w.viewId,
      name: s.model.views[w.viewId]?.name ?? '',
      active: i === s.active,
    })),
    selection,
    tool: s.tool.id,
    undo: s.editor.history.slice(-UNDO_SHOWN),
    batch,
    aiWindow: aiState(s).status,
    counts,
  };
}
