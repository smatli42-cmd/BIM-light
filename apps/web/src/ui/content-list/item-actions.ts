// Co umí řádek v seznamech Obsahu (navrh-obsah 2.6): otevřít, přejmenovat, duplikovat, smazat a odebrat z Pohledů.
// Každý druh stejným příkazem z registru jako dnešní Obsah a AI; otevření je stav okna.
import { instancesOf, pieceSections, viewFolderOf, type Id, type ViewRef } from '@bim-light/core';
import {
  openRoomElevation,
  openSchedule,
  openSection,
  openSheet,
  windowSheet,
} from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { openStorey } from '../../session/sets.ts';
import { viewPicked } from '../../session/side-panel.ts';
import { mayDelete } from '../../session/ask-on-sheets.ts';
import {
  deleteView,
  duplicateRoomElevation,
  duplicateSchedule,
  duplicateSection,
  duplicateView,
} from '../../session/view-actions.ts';
import { openInActive } from '../../session/windows.ts';
import { open3DView } from '../../view3d/state.ts';
import { selectGroupType } from './group-types.ts';
import { tabLabel } from '../layout/WindowTabs.tsx';
import { closeOrganizer, type PlaceSource } from '../sheet/organizer-actions.ts';
import { renameSource } from '../sheet/rename.ts';
import { renameStorey } from '../storeys/storey-actions.ts';
import type { ItemKind, ListItem } from './types.ts';

const OPEN: Readonly<Record<ItemKind, (s: Session, id: Id) => void>> = {
  storey: openStorey,
  section: openSection,
  roomElevation: openRoomElevation,
  view3d: open3DView,
  schedule: openSchedule,
  view: openInActive,
  groupType: selectGroupType,
};

/** Obnoví automatické pohledy (smazané vrátí, posunuté odemkne): příkaz elevation.create. */
export function restoreElevations(s: Session) {
  if (s.run('elevation.create', {}).ok) s.toast('Pohledy 1–4 obnoveny podle obrysu budovy.');
}

export function openRow(s: Session, x: Pick<ListItem, 'kind' | 'id'>) {
  OPEN[x.kind](s, x.id);
  if (x.kind !== 'groupType') viewPicked(s);
}

/** Zdroj kresby pro Pohledy a výkres; skupina prvků pohled není. */
export const sourceOf = (x: ListItem): PlaceSource | null =>
  x.kind === 'groupType' ? null : { kind: x.kind, id: x.id };

export function renameRow(s: Session, x: ListItem, name: string) {
  if (x.kind === 'storey') return renameStorey(s, x.id, name);
  if (x.kind === 'groupType') {
    const first = instancesOf(s.model, x.id)[0];
    if (first) s.run('group.rename', { groupId: first.id, name });
    return;
  }
  const source = sourceOf(x);
  if (source) renameSource(s, source, name);
}

const DUPLICATE: Partial<Record<ItemKind, (s: Session, id: Id) => unknown>> = {
  section: duplicateSection,
  roomElevation: duplicateRoomElevation,
  schedule: duplicateSchedule,
  view: duplicateView,
};
export const canDuplicate = (x: ListItem): boolean => x.kind in DUPLICATE;

/** Kopie se otevře. Kopie řezu nebo výkresu z Pohledů do nich zase patří (jeden krok Zpět). */
export function duplicateRow(s: Session, x: ListItem, fromViews: boolean) {
  const source = sourceOf(x);
  if (!fromViews || x.kind === 'view' || !source) return void DUPLICATE[x.kind]?.(s, x.id);
  const r = s.run('organizer.addView', { source, copy: true });
  if (r.ok && r.created[0]) OPEN[x.kind](s, r.created[0]);
}

const DELETE: Partial<Record<ItemKind, (s: Session, id: Id) => unknown>> = {
  section: (s, sectionId) => s.run('section.delete', { sectionId }),
  roomElevation: (s, roomElevationId) => s.run('roomElevation.delete', { roomElevationId }),
  view3d: (s, viewId) => s.run('view3d.delete', { viewId }),
  schedule: (s, scheduleId) => s.run('schedule.delete', { scheduleId }),
  view: (s, viewId) => deleteView(s, viewId),
};
export const canRemove = (x: ListItem): boolean => x.kind in DELETE;

/** Proč Delete na řádku nic nesmaže. */
export const keptReason = (x: ListItem): string =>
  x.kind === 'storey' ? 'Podlaží smažeš v Nastavení podlaží.' : `${x.full} odsud smazat nejde.`;

/** V Pohledech řez, výkres místnosti a 3D jen odebere (v Projektu i na výkresech zůstane), jinak smaže. */
export function removeRow(s: Session, x: ListItem, fromViews: boolean) {
  if (fromViews && x.kind !== 'view') removeFromViews(s, sourceOf(x));
  // Uložený pohled se ptá sám (session/view-actions.ts).
  else if (x.kind === 'view' || mayDelete(s, [{ ...x, name: x.full }])) DELETE[x.kind]?.(s, x.id);
}

export function removeFromViews(s: Session, source: PlaceSource | null) {
  if (source && s.run('organizer.removeView', { source }).ok)
    s.toast('Odebráno z Pohledů. V Projektu i na výkresech zůstává.');
}

export function addToViews(s: Session, source: PlaceSource, name: string) {
  if (!s.run('organizer.addView', { source }).ok) return;
  const { kind, id } = source;
  const piece = kind === 'pieceDrawing' ? pieceSections(s.model, id)[0]?.id : undefined;
  const folder = viewFolderOf(s.model, piece ? { kind: 'section', id: piece } : ({ kind, id } as ViewRef));
  s.toast(`Zařazeno do Pohledů: ${name}${folder ? `, složka ${folder.name}` : ''}.`);
}

/** Umístí pohled na výkres (bez `sheetId` na nový); z Projektu ho nejdřív zařadí do Pohledů. Jeden krok Zpět. */
export function placeRow(s: Session, x: ListItem, sheetId?: Id) {
  const source = sourceOf(x);
  if (!source) return;
  const mark = s.editor.mark();
  const add = x.inViews === false;
  if (add && !s.run('organizer.addView', { source }).ok) return;
  // Nový výkres dostane formát, na který se kresba vejde.
  const r = sheetId
    ? s.run('sheet.place', { source, sheetId })
    : s.run('organizer.placeViews', { sources: [source] });
  // Bez zápisu není co vracet a Znovu zůstane.
  if (!r.ok) return add ? s.editor.rollback(mark) : undefined;
  s.editor.squash(mark, 'Umístit na výkres');
  tellPlaced(s, sheetId ?? r.created[0]);
}

/** Všechny pohledy kusu na výkres (bez `sheetId` na nový). */
export function placePiece(s: Session, drawingId: Id, sheetId?: Id) {
  const r = s.run('pieceDrawing.place', { drawingId, ...(sheetId && { sheetId }) });
  if (r.ok) tellPlaced(s, sheetId ?? r.created[0]);
}

/** Řekne, kam pohled přišel; výkres se otevře až na přání, aby se dalo umisťovat dál. */
export function tellPlaced(s: Session, sheetId: Id | undefined, what = '') {
  if (!sheetId || !s.model.sheets[sheetId]) return;
  const name = tabLabel(s, { kind: 'sheet', id: sheetId });
  const text = what ? `${what} na výkresu ${name}.` : `Na výkresu ${name}.`;
  if (windowSheet(s, s.active)?.id === sheetId) s.toast(text);
  else
    s.toast(text, 'ok', { label: 'Otevřít výkres', run: () => (closeOrganizer(s), openSheet(s, sheetId)) });
}
