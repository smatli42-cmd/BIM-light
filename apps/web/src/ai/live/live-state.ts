// Stav programu pro AI (nástroj app_state, navrh-most-nazivo část 3, M1): projekt, aktivní pohled, okna,
// výběr, nástroj, kroky Zpět a dávka. Jen čte; počty prvků bere z dotazu project.summary (žádný ruční výčet
// druhů). Chyby programu od připojení (M2) drží live-errors.ts.
import { LIVE_ERRORS_SHOWN, type LiveAppError, type LiveAppState } from '@bim-light/core';
import { foreignChange, shownChange } from '../../session/changed-file.ts';
import { isDirty, projectState } from '../../session/project.ts';
import { shownView, windowSection, windowSite } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { active3d, is3DFocused, view3d } from '../../view3d/state.ts';
import { aiState } from '../ai-state.ts';
import { lastCrash } from './live-log.ts';
import { drawingErrors } from './live-drawing-errors.ts';
import { liveErrors } from './live-errors.ts';

const UNDO_SHOWN = 10;

/** Pracuje se ve 3D okně (klik do něj, nebo 3D nahradilo jediné okno)? */
export const in3D = (s: Session): boolean => is3DFocused(s) || (view3d(s).open && view3d(s).solo);

/** Aktivní pohled: půdorys nebo řez aktivního okna a otevřený 3D pohled; mode = kde se pracuje (app_view). */
export function viewOf(s: Session): LiveAppState['view'] {
  const v = windowSection(s, s.active) ?? shownView(s);
  if (!v) return null;
  const storey = 'storeyId' in v ? s.model.storeys[v.storeyId] : null;
  const v3 = view3d(s).open ? active3d(s) : null;
  return {
    id: v.id,
    name: v.name,
    storey: storey ? { id: storey.id, name: storey.name } : null,
    style: s.model.display.styles[v.styleId]?.name ?? null,
    scale: v.scale,
    mode: in3D(s) ? '3d' : '2d',
    view3d: v3 ? { id: v3.id, name: v3.name } : null,
  };
}

/** V programu je stará verze souboru: AI to má říct dřív, než začne pracovat (docs/STAV-ukladani.md 38). */
function fileChanged(s: Session): string | null {
  const c = foreignChange(s);
  if (!c) return null;
  const what = `Soubor ${projectState(s).fileName ?? ''} změnil ${c.at.toLocaleString('cs-CZ')} někdo jiný, v programu je stará verze.`;
  const how = c.newer
    ? 'Uložila ho novější verze programu, tahle ho neotevře.'
    : shownChange(s)
      ? 'Ať v liště nahoře nejdřív klikne na Načíst.'
      : 'Ať soubor nejdřív znovu otevře (Soubor › Otevřít…).';
  return `${what} Než začneš pracovat, řekni to uživateli. ${how}`;
}

/** Chyby od připojení a za nimi to, co se v modelu nedá spočítat nebo nakreslit teď. */
const withDrawing = (log: ReturnType<typeof liveErrors>, now: readonly LiveAppError[]) => ({
  errors: [...log.errors, ...now].slice(-LIVE_ERRORS_SHOWN),
  errorCount: log.errorCount + now.length,
});

export function liveAppState(s: Session, batch: string | null): LiveAppState {
  const summary = s.editor.query('project.summary', {});
  const counts = summary.ok ? (summary.data as { counts: Record<string, number> }).counts : {};
  const selection = Object.fromEntries(Object.entries(s.selection.byKind()).filter(([, ids]) => ids.length));
  return {
    project: {
      name: s.model.project.name,
      fileName: projectState(s).fileName ?? null,
      unsaved: isDirty(s),
      fileChanged: fileChanged(s),
      schemaVersion: s.model.schemaVersion,
    },
    view: viewOf(s),
    windows: s.windows.map((w, i) => {
      const v = windowSection(s, i) ?? windowSite(s, i) ?? s.model.views[w.viewId];
      return { viewId: v?.id ?? w.viewId, name: v?.name ?? '', active: i === s.active };
    }),
    selection,
    tool: s.tool.id,
    undo: s.editor.history.slice(-UNDO_SHOWN),
    batch,
    aiWindow: aiState(s).status,
    counts,
    ...lastCrash(s),
    ...withDrawing(liveErrors(), drawingErrors(s)),
  };
}
