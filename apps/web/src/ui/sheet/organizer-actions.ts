// Akce Organizátoru (návrh výkresových listů 3.3): otevření okna, výběr ve sloupcích a přetažení. Model mění
// jen příkazy jádra (organizer.addViews, organizer.placeViews, sheet.move…) – stejně jako AI; každé přetažení = jeden krok Zpět.
import { scaleLabel, sourceInfo, type Id, type Model, type SheetSourceKind } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openSheet } from '../../session/section-windows.ts';

/** Místo v modelu (podlaží, řez, výkres místnosti, 3D pohled, výkaz), uložený pohled nebo celý výkres kusu. */
export type PlaceSource = { kind: 'storey' | 'pieceDrawing' | SheetSourceKind; id: Id };

/** Měřítko vpravo v řádku (perspektiva ho nemá). */
export function noteOf(m: Model, source: { kind: SheetSourceKind; id: Id }): string {
  const info = sourceInfo(m, source);
  return info ? scaleLabel(info) : '';
}

export const SOURCE_MIME = 'application/x-bim-sheet-source';
export const SHEET_MIME = 'application/x-bim-sheet';

interface OrganizerState {
  sheetId: Id | null;
  folderId: Id | null;
  /** Vybrané řádky sloupců Projekt a Pohledy. */
  picked: Readonly<Record<'project' | 'views', ReadonlySet<Id>>>;
}

const opened = new WeakMap<Session, OrganizerState>();

export function openOrganizer(s: Session) {
  const picked = { project: new Set<Id>(), views: new Set<Id>() };
  opened.set(s, { sheetId: null, folderId: null, picked });
  s.changed();
}

export function closeOrganizer(s: Session) {
  opened.delete(s);
  s.changed();
}

/** Stav Organizátoru; výkres nebo složka, které mezitím zmizely (Zpět, AI), se zapomenou. */
export function organizerState(s: Session): OrganizerState | null {
  const st = opened.get(s);
  if (!st) return null;
  if (st.sheetId && !s.model.sheets[st.sheetId]) st.sheetId = null;
  if (st.folderId && !s.model.sheetFolders[st.folderId]) st.folderId = null;
  return st;
}

export function pick(s: Session, patch: Partial<OrganizerState>) {
  const st = opened.get(s);
  if (!st) return;
  Object.assign(st, patch);
  s.changed();
}

/** Výkres → jiná složka / pořadí (sheet.move). */
export function moveSheet(s: Session, sheetId: Id, folderId: Id | null, index?: number) {
  s.run('sheet.move', { sheetId, folderId, ...(index === undefined ? {} : { index }) });
}

export function openFromOrganizer(s: Session, sheetId: Id) {
  closeOrganizer(s);
  openSheet(s, sheetId);
}

/** Čtení přetahovaných dat (řádky sloupců Projekt a Pohledy, nebo výkres). */
export function dragData(e: DragEvent): { sources?: PlaceSource[]; sheetId?: Id } {
  const raw = e.dataTransfer?.getData(SOURCE_MIME);
  if (raw) return { sources: JSON.parse(raw) as PlaceSource[] };
  const sheetId = e.dataTransfer?.getData(SHEET_MIME);
  return sheetId ? { sheetId } : {};
}
