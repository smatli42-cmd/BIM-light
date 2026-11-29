// Skupiny prvků v rozhraní (pravidla-interakce: Skupiny prvků): klik vybere celou skupinu, Tab / dvojklik
// jeden prvek, Seskupit s názvem (Ctrl+G), Zrušit (Ctrl+Shift+G), režim Upravit skupinu (jeden krok Undo).
// Model mění jen příkazy jádra group.* (stejné jako pro AI); tady je jen stav rozhraní.
import { idsByKind, leafMembers, topGroupOf, type Id, type Model } from '@bim-light/core';
import type { Session } from './session.ts';

export interface GroupUi {
  /** Okno názvu nové skupiny (Seskupit). */
  dialog: { ids: Id[]; name: string } | null;
  /** Režim Upravit skupinu: skupina a délka historie na začátku (Hotovo sloučí kroky do jednoho). */
  edit: { groupId: Id; start: number } | null;
  /** Poslední volba kopie: Propojená (true) / Samostatná (false). */
  linked: boolean;
}

const state = new WeakMap<Session, GroupUi>();

export function groupUi(s: Session): GroupUi {
  let ui = state.get(s);
  if (!ui) state.set(s, (ui = { dialog: null, edit: null, linked: true }));
  return ui;
}

/** Všechna vybraná id (všech druhů). */
export function selectedIds(s: Session): Id[] {
  const x = s.selection;
  return [
    ...x.walls,
    ...x.slabs,
    ...x.roofs,
    ...x.beams,
    ...x.openings,
    ...x.slabOpenings,
    ...x.rooms,
    ...x.dims,
    ...x.levelDims,
  ];
}

/** Nastaví výběr z id libovolných druhů. */
export function selectIds(s: Session, ids: readonly Id[]) {
  const k = idsByKind(s.model, ids);
  s.selection.set(
    k.wall,
    k.dimension,
    k.opening,
    k.slab,
    k.slabOpening,
    k.room,
    [],
    k.levelDim,
    k.roof,
    k.beam,
  );
}

/** Členové skupiny, které jde vybrat (otvory se vyberou se svou stěnou). */
const pickable = (m: Model, groupId: Id) => leafMembers(m, groupId);

/** Nejvyšší skupiny, které jsou vybrané celé. */
export function selectedGroups(s: Session): Id[] {
  const ids = new Set(selectedIds(s));
  const tops = new Set([...ids].map((id) => topGroupOf(s.model, id)).filter((g): g is Id => !!g));
  return [...tops].filter((g) => pickable(s.model, g).every((id) => ids.has(id)));
}

/**
 * Po kliku / rámečku: vybraný prvek ve skupině přibere celou skupinu; Shift / Ctrl (toggle) odebraný prvek
 * ubere celou skupinu. Beze změny výběru nic (prvek vybraný Tabem zůstane sám). V režimu Upravit skupinu
 * se vybírají jednotlivé prvky.
 */
export function afterPick(s: Session, before: readonly Id[], toggle: boolean) {
  if (groupUi(s).edit) return;
  const now = selectedIds(s);
  const was = new Set(before);
  const added = now.filter((id) => !was.has(id));
  const removed = before.filter((id) => !now.includes(id));
  if (!added.length && !removed.length) return;
  const m = s.model;
  const whole = (ids: readonly Id[]) =>
    ids.flatMap((id) => topGroupOf(m, id) ?? []).flatMap((g) => pickable(m, g));
  const drop = new Set(toggle ? whole(removed) : []);
  const add = whole(toggle ? added : now).filter((id) => !drop.has(id) && !now.includes(id));
  if (!drop.size && !add.length) return;
  selectIds(s, [...now.filter((id) => !drop.has(id)), ...add]);
}

/** Tab / dvojklik: prvek pod kurzorem ve vybrané skupině se vybere sám (kóty a úpravy jen jemu). */
export function pickInside(s: Session, id: Id | null): boolean {
  if (!id || !topGroupOf(s.model, id)) return false;
  const sel = selectedIds(s);
  if (!sel.includes(id) || sel.length === 1) return false;
  selectIds(s, [id]);
  s.changed();
  return true;
}

/** Ctrl+G / Seskupit: otevře okno s názvem. */
export function startGroup(s: Session): boolean {
  const ids = selectedIds(s);
  if (!ids.length) return false;
  const used = new Set(Object.values(s.model.groupTypes).map((t) => t.name));
  let n = 1;
  while (used.has(`Skupina ${n}`)) n++;
  groupUi(s).dialog = { ids, name: `Skupina ${n}` };
  s.changed();
  return true;
}

export function confirmGroup(s: Session, name: string) {
  const d = groupUi(s).dialog;
  groupUi(s).dialog = null;
  if (d) s.run('group.create', { memberIds: d.ids, name });
  s.changed();
}

/** Ctrl+Shift+G / Zrušit skupinu: vybrané skupiny se zruší, prvky zůstanou vybrané. */
export function ungroupSelected(s: Session): boolean {
  const groups = selectedGroups(s);
  if (!groups.length) return false;
  s.run('group.ungroup', { groupIds: groups });
  s.changed();
  return true;
}

/** Ctrl+G se Shiftem zruší, bez něj seskupí. */
export const groupKey = (s: Session, shift: boolean): boolean => (shift ? ungroupSelected(s) : startGroup(s));

/** Režim Upravit skupinu: ostatní prvky ztlumené, úpravy jednotlivých prvků, Hotovo = jeden krok. */
export function startEdit(s: Session, groupId: Id) {
  groupUi(s).edit = { groupId, start: s.editor.history.length };
  s.selection.clear();
  s.changed();
}

export function finishEdit(s: Session, ok: boolean) {
  const e = groupUi(s).edit;
  if (!e) return;
  groupUi(s).edit = null;
  if (ok) s.editor.squash(e.start, 'Upravit skupinu');
  else s.editor.rollback(e.start);
  s.selection.prune(s.model);
  if (s.model.groups[e.groupId]) selectIds(s, pickable(s.model, e.groupId));
  s.changed();
}

/** Přidat / odebrat vybrané prvky v režimu úprav. */
export function editMembers(s: Session, add: boolean) {
  const e = groupUi(s).edit;
  const ids = selectedIds(s);
  if (!e || !ids.length) return;
  s.run('group.setMembers', { groupId: e.groupId, ...(add ? { add: ids } : { remove: ids }) });
  s.changed();
}

/** Prvky upravované skupiny (ostatní se kreslí ztlumeně), nebo null mimo režim úprav. */
export function editedIds(s: Session): ReadonlySet<Id> | null {
  const e = groupUi(s).edit;
  if (!e) return null;
  const ids = new Set(pickable(s.model, e.groupId));
  for (const o of Object.values(s.model.openings)) if (ids.has(o.hostId)) ids.add(o.id);
  return ids;
}

/** Parametr `groups` pro selection.copy / copyArray podle poslední volby Propojená / Samostatná. */
export function groupCopyParam(s: Session): { groups?: 'linked' | 'independent' } {
  if (!selectedGroups(s).length) return {};
  return { groups: groupUi(s).linked ? 'linked' : 'independent' };
}

/** Otočení / zrcadlení vybraných celých skupin (R, F) přes group.transform; false = ve výběru nejsou. */
export function transformGroups(
  s: Session,
  t:
    | { rotate: { center: { x: number; y: number }; angleDeg: number } }
    | { mirror: { a: { x: number; y: number }; b: { x: number; y: number } } },
  copy: boolean,
): boolean {
  const groupIds = selectedGroups(s);
  if (!groupIds.length) return false;
  s.run('group.transform', { groupIds, ...t, copy, linked: groupUi(s).linked });
  return true;
}
