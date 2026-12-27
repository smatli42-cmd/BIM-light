// Akce Organizátoru (návrh výkresových listů 3.3): otevření okna, výběr ve sloupcích a přetažení. Model mění
// jen příkazy jádra (view.save, sheet.place, sheet.move…) – stejně jako AI; každé přetažení = jeden krok Zpět.
import {
  organizerViews,
  scaleLabel,
  sourceInfo,
  type Id,
  type Model,
  type SheetSourceKind,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openSheet } from '../../session/section-windows.ts';

/**
 * Co jde táhnout: místo v modelu (podlaží, řez, výkres místnosti, 3D pohled), uložený pohled nebo celý výkres kusu
 * (`fromViews` = uchopený ve sloupci Pohledy: na list jdou jen jeho pohledy, které v Pohledech jsou).
 */
export type PlaceSource = {
  kind: 'storey' | 'pieceDrawing' | SheetSourceKind;
  id: Id;
  fromViews?: boolean;
};

/** Měřítko vpravo v řádku (perspektiva ho nemá). */
export function noteOf(m: Model, source: { kind: SheetSourceKind; id: Id }): string {
  const info = sourceInfo(m, source);
  return info ? scaleLabel(info) : '';
}

export const SOURCE_MIME = 'application/x-bim-sheet-source';
export const SHEET_MIME = 'application/x-bim-sheet';

interface OrganizerState {
  source: PlaceSource | null;
  sheetId: Id | null;
  folderId: Id | null;
  /** Vybrané řádky sloupců Projekt a Pohledy (OB5). */
  picked: Readonly<Record<'project' | 'views', ReadonlySet<Id>>>;
}

const opened = new WeakMap<Session, OrganizerState>();

export function openOrganizer(s: Session) {
  const picked = { project: new Set<Id>(), views: new Set<Id>() };
  opened.set(s, { source: null, sheetId: null, folderId: null, picked });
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

/** Místo → Pohledy: podlaží se uloží jako pohled, řez, výkres místnosti (spárořez) a 3D pohled se zařadí, výkres kusu všemi pohledy (organizer.addView). */
export function saveAsView(s: Session, src: PlaceSource) {
  if (src.kind === 'view' || src.kind === 'schedule') return;
  s.run('organizer.addView', { source: { kind: src.kind, id: src.id } });
}

/** Pohledy výkresu kusu, které jsou ve sloupci Pohledy. */
const listed = (s: Session, drawingId: Id): Id[] =>
  organizerViews(s.model).flatMap((v) => (v.piece?.drawingId === drawingId ? [v.id] : []));

/** Pohled nebo místo → výkres (sheetId), složka (nový výkres v ní) nebo prázdno (nový výkres bez složky). */
export function place(s: Session, src: PlaceSource, target: { sheetId?: Id; folderId?: Id | null }) {
  const params = target.sheetId
    ? { sheetId: target.sheetId }
    : target.folderId
      ? { folderId: target.folderId }
      : {};
  const r =
    src.kind === 'pieceDrawing'
      ? s.run('pieceDrawing.place', { ...params, drawingId: src.id, ...(src.fromViews && { viewIds: listed(s, src.id) }) }) // prettier-ignore
      : s.run('sheet.place', { ...params, source: { kind: src.kind, id: src.id } });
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

/** Čtení přetahovaných dat (zdroj, víc vybraných řádků, nebo výkres). */
export function dragData(e: DragEvent): { source?: PlaceSource; sources?: PlaceSource[]; sheetId?: Id } {
  const raw = e.dataTransfer?.getData(SOURCE_MIME);
  const data = raw ? (JSON.parse(raw) as PlaceSource | PlaceSource[]) : null;
  if (data) return Array.isArray(data) ? { sources: data } : { source: data };
  const sheetId = e.dataTransfer?.getData(SHEET_MIME);
  return sheetId ? { sheetId } : {};
}
