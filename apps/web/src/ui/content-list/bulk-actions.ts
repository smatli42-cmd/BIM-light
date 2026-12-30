// Hromadné úpravy vybraných řádků (navrh-obsah 2.7, OB4, maketa h…()): každá jedním příkazem jádra organizer.… nebo
// viewFolder.… = jeden krok Zpět; hlášky podle makety.
import { viewSheets, type Id, type ViewRef } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { mayDelete } from '../../session/ask-on-sheets.ts';
import { leaveViews } from '../../session/view-actions.ts';
import { refOf } from './folder-menu.ts';
import { canRemove, sourceOf, tellPlaced } from './item-actions.ts';
import { viewsWord, type ListItem } from './types.ts';

type Rows = readonly ListItem[];

/** Každý pohled jednou: při dělení podle výkresu má řádek ve dvou skupinách. */
export const uniqueRows = (rows: Rows): ListItem[] => [...new Map(rows.map((x) => [x.key, x])).values()];

/** Pohledy v Pohledech jako odkazy pro příkazy. */
export const refsOf = (rows: Rows): ViewRef[] => rows.flatMap((x) => refOf(x) ?? []);

const canList = (x: ListItem): boolean => x.kind === 'storey' || refOf(x) !== null;

/** Vybrané z Projektu do Pohledů, případně do složky; vrátí, zda se něco stalo. */
export function addRows(s: Session, rows: Rows, viewFolderId?: Id): boolean {
  const all = rows.filter(canList);
  // Do složky se přesune i to, co už v Pohledech je; bez složky není co dělat.
  const fresh = viewFolderId ? all : all.filter((x) => !x.inViews);
  const had = all.filter((x) => x.inViews).length;
  if (!fresh.length) {
    s.toast(all.length ? 'Vybrané už v Pohledech jsou.' : 'Výkazy a skupiny do Pohledů nepatří.');
    return false;
  }
  const sources = fresh.flatMap((x) => sourceOf(x) ?? []);
  if (!s.run('organizer.addViews', { sources, ...(viewFolderId && { viewFolderId }) }).ok) return false;
  const folder = viewFolderId && s.model.viewFolders[viewFolderId]?.name;
  const rest = had && !viewFolderId ? `, ${had} už tam ${had === 1 ? 'byl' : 'bylo'}` : '';
  s.toast(`Zařazeno do Pohledů: ${fresh.length}${rest}${folder ? `, složka ${folder}` : ''}.`);
  return true;
}

/** Vybrané na výkres (bez `sheetId` na nový, ve složce výkresů `folderId`); vrátí výkres. */
export function placeSources(
  s: Session,
  sources: readonly { readonly kind: string; readonly id: Id }[],
  target: { readonly sheetId?: Id | undefined; readonly folderId?: Id | null | undefined },
): Id | undefined {
  const { sheetId, folderId } = target;
  const list = sources.map(({ kind, id }) => ({ kind, id }));
  const where = sheetId ? { sheetId } : folderId ? { folderId } : {};
  const r = s.run('organizer.placeViews', { sources: list, ...where });
  return r.ok ? (sheetId ?? r.created[0]) : undefined;
}

export function placeRows(s: Session, rows: Rows, sheetId?: Id) {
  const sources = rows.flatMap((x) => sourceOf(x) ?? []);
  const on = placeSources(s, sources, { sheetId });
  if (on) tellPlaced(s, on, viewsWord(sources.length));
}

/** Měřítko, sada, návrat ke stylu nebo zámek vybraných pohledů. */
export function updateRows(s: Session, rows: Rows, patch: Readonly<Record<string, unknown>>, what: string) {
  if (s.run('organizer.updateViews', { views: refsOf(rows), ...patch }).ok)
    s.toast(`${what}: ${viewsWord(rows.length)}.`);
}

/** Uložené půdorysy a situace; jen ony mají úpravy proti stylu a zámek. */
export const savedRows = (rows: Rows): ListItem[] => rows.filter((x) => x.kind === 'view');

/** Odebere z Pohledů; uložené půdorysy se tím smažou, proto se na ty z výkresů zeptá (jako u jednoho pohledu). */
export function removeRows(s: Session, rows: Rows, ask = (t: string) => window.confirm(t)): boolean {
  const saved = savedRows(rows).map((x) => x.id);
  const used = saved.filter((id) => viewSheets(s.model, id).length);
  const where = [...new Set(used.flatMap((id) => viewSheets(s.model, id)))].join(', ');
  if (
    used.length &&
    !ask(`Smažou se i uložené pohledy na výkresech ${where}. Zůstane tam prázdné místo. Odebrat?`)
  )
    return false;
  leaveViews(s, saved);
  const ok = s.run('organizer.removeViews', { views: refsOf(rows) }).ok;
  if (ok) s.toast(`Odebráno z Pohledů: ${rows.length}.`);
  return ok;
}

/** Co jde z Projektu smazat: podlaží jen v Nastavení podlaží. */
export const removable = (rows: Rows): ListItem[] => rows.filter(canRemove);

export function deleteRows(s: Session, rows: Rows, ask?: (t: string) => boolean): boolean {
  const list = removable(rows);
  if (
    !mayDelete(
      s,
      list.map((x) => ({ ...x, name: x.full })),
      ask,
    )
  )
    return false;
  const ok = s.run('organizer.deleteViews', { sources: list.flatMap((x) => sourceOf(x) ?? []) }).ok;
  if (ok) s.toast(`Smazáno: ${list.length}.`);
  return ok;
}
