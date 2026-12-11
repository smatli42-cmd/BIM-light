// Akce Organizátoru (návrh výkresových listů 3.3): otevření okna, výběr ve sloupcích a přetažení. Model mění
// jen příkazy jádra (view.save, sheet.place, sheet.move…) – stejně jako AI; každé přetažení = jeden krok Zpět.
import { workingViewOf, type Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openSheet } from '../../session/section-windows.ts';

/** Co jde táhnout: místo v modelu (podlaží, řez, výkres místnosti) nebo uložený pohled. */
export type PlaceSource = { kind: 'storey' | 'view' | 'section' | 'roomElevation'; id: Id };

export const SOURCE_MIME = 'application/x-bim-sheet-source';
export const SHEET_MIME = 'application/x-bim-sheet';

interface OrganizerState {
  source: PlaceSource | null;
  sheetId: Id | null;
  folderId: Id | null;
}

const opened = new WeakMap<Session, OrganizerState>();

export function openOrganizer(s: Session) {
  opened.set(s, { source: null, sheetId: null, folderId: null });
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

/** Místo → Pohledy: uloží pohled podlaží z pracovního okna (řez a výkres místnosti už pohled jsou). */
export function saveAsView(s: Session, src: PlaceSource) {
  if (src.kind !== 'storey') {
    s.toast('Řez a výkres místnosti jsou pohledy samy – táhni je rovnou na výkres.', 'ok');
    return;
  }
  const work = workingViewOf(s.model, src.id);
  if (work) s.run('view.save', { viewId: work.id });
}

/** Pohled nebo místo → výkres (sheetId), složka (nový výkres v ní) nebo prázdno (nový výkres bez složky). */
export function place(s: Session, src: PlaceSource, target: { sheetId?: Id; folderId?: Id | null }) {
  const params = target.sheetId
    ? { sheetId: target.sheetId }
    : target.folderId
      ? { folderId: target.folderId }
      : {};
  const r = s.run('sheet.place', { ...params, source: src });
  const sheetId = target.sheetId ?? (r.ok ? r.created[0] : undefined);
  if (r.ok && sheetId) pick(s, { sheetId });
}

/** Výkres → jiná složka / pořadí (sheet.move). */
export function moveSheet(s: Session, sheetId: Id, folderId: Id | null, index?: number) {
  s.run('sheet.move', { sheetId, folderId, ...(index === undefined ? {} : { index }) });
}

export function openFromOrganizer(s: Session, sheetId: Id) {
  closeOrganizer(s);
  openSheet(s, sheetId);
}

/** Čtení přetahovaných dat (zdroj nebo výkres). */
export function dragData(e: DragEvent): { source?: PlaceSource; sheetId?: Id } {
  const raw = e.dataTransfer?.getData(SOURCE_MIME);
  if (raw) return { source: JSON.parse(raw) as PlaceSource };
  const sheetId = e.dataTransfer?.getData(SHEET_MIME);
  return sheetId ? { sheetId } : {};
}
