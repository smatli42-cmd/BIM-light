// Skupiny prvků v rozhraní (pravidla-interakce: Skupiny prvků): klik vybere celou skupinu, Tab / dvojklik
// jeden prvek, Seskupit s názvem (Ctrl+G), Zrušit (Ctrl+Shift+G), režim Upravit skupinu (jeden krok Undo).
// Model mění jen příkazy jádra group.* (stejné jako pro AI); tady je jen stav rozhraní.
import { leafMembers, pickIdsOf, topGroupOf, type HistoryMark, type Id, type Model } from '@bim-light/core';
import { historyChanged, openUndoScope } from './history.ts';
import { uiPick, type PickKey } from './selection.ts';
import type { Session } from './session.ts';

export interface GroupUi {
  /** Okno názvu nové skupiny (Seskupit). */
  dialog: { ids: Id[]; name: string } | null;
  /** Režim Upravit skupinu: skupina a značka v historii na začátku (Hotovo sloučí kroky do jednoho). */
  edit: { groupId: Id; start: HistoryMark; base: Model } | null;
  /** Poslední volba kopie: Propojená (true) / Samostatná (false). */
  linked: boolean;
  /** Pozastavit skupiny (Alt+G, Archicad Suspend Groups; rozbor 18): klik vybírá jednotlivé prvky. */
  suspended: boolean;
}

const state = new WeakMap<Session, GroupUi>();

export function groupUi(s: Session): GroupUi {
  let ui = state.get(s);
  if (!ui) state.set(s, (ui = { dialog: null, edit: null, linked: true, suspended: false }));
  return ui;
}

/** Klíče výběru, které skupiny neznají: značka řezu a 2D kresba členem skupiny být nemohou. */
const UNGROUPED: readonly PickKey[] = ['sectionIds', 'draftIds'];

/** Vybraná id všech druhů, které skupiny znají. */
export const selectedIds = (s: Session): Id[] => s.selection.ids(UNGROUPED);

/**
 * Nastaví výběr z id libovolných druhů (klíč výběru určí registr). `keep` = vybrané řezy a 2D kresba
 * zůstanou (Shift – nic se neubere, revize 52-1).
 */
export function selectIds(s: Session, ids: readonly Id[], keep = false) {
  const now = s.selection.byKind();
  const kept = keep ? Object.fromEntries(UNGROUPED.map((k) => [k, now[k] ?? []])) : {};
  s.selection.setKinds({ ...uiPick(pickIdsOf(s.model, ids)), ...kept });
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
  if (groupUi(s).edit || groupUi(s).suspended) return;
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
  selectIds(s, [...now.filter((id) => !drop.has(id)), ...add], true);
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
  const r = d && s.run('group.create', { memberIds: d.ids, name });
  if (d && r?.ok) {
    const g = s.model.groups[r.created?.[0] ?? ''];
    const left = d.ids.filter((id) => s.model.dimensions[id] && !g?.memberIds.includes(id)).length;
    // Kóta vedoucí i mimo skupinu se do skupiny nevezme (skupiny-rozbor chyba 3).
    if (left) s.toast(`Kóty vedoucí mimo skupinu nejsou ve skupině (${left}).`, 'bad');
  }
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

/** Počátek jediné vybrané skupiny jako značka v půdorysu (Revit modrý bod; skupiny-rozbor 12). */
export function withGroupOrigin<T extends { markers?: readonly { x: number; y: number }[] }>(
  s: Session,
  o: T,
): T {
  const [one, ...more] = selectedGroups(s);
  const g = one && !more.length ? s.model.groups[one] : undefined;
  if (!g || g.storeyId !== s.storeyId) return o;
  return { ...o, markers: [...(o.markers ?? []), { x: g.placement.x, y: g.placement.y }] };
}

/** Alt+G: Pozastavit skupiny zapne / vypne (rozbor 18). */
export function toggleSuspend(s: Session): boolean {
  const ui = groupUi(s);
  ui.suspended = !ui.suspended;
  s.toast(
    ui.suspended ? 'Skupiny pozastavené – klik vybere jednotlivý prvek (Alt+G vrátí).' : 'Skupiny zapnuté.',
  );
  s.changed();
  return true;
}

/** Ctrl+G se Shiftem zruší, bez něj seskupí. */
export const groupKey = (s: Session, shift: boolean): boolean => (shift ? ungroupSelected(s) : startGroup(s));

/** Režim Upravit skupinu: ostatní prvky ztlumené, úpravy jednotlivých prvků, Hotovo = jeden krok. */
export function startEdit(s: Session, groupId: Id) {
  if (groupUi(s).edit) finishEdit(s, true);
  // Zpět v režimu úprav se zastaví na vstupu; Hotovo / Zrušit pracují s touž značkou (revize 04-1).
  const start = openUndoScope(s, 'group-edit', () => groupUi(s).edit !== null);
  groupUi(s).edit = { groupId, start, base: s.model };
  s.selection.clear();
  s.changed();
}

export function finishEdit(s: Session, ok: boolean) {
  const e = groupUi(s).edit;
  if (!e) return;
  // Co se v režimu úprav nakreslilo, patří skupině (Revit; skupiny-rozbor 10).
  const fresh = ok && s.model.groups[e.groupId] ? drawnSince(e.base, s.model) : [];
  if (fresh.length) s.run('group.setMembers', { groupId: e.groupId, add: fresh });
  groupUi(s).edit = null;
  if (ok) s.editor.squash(e.start, 'Upravit skupinu');
  else s.editor.rollback(e.start);
  // Historie se přepsala: rozdělaný nástroj si nesmí držet kroky ani prvky z režimu úprav.
  historyChanged(s);
  s.selection.prune(s.model);
  if (s.model.groups[e.groupId]) selectIds(s, pickable(s.model, e.groupId));
  s.changed();
}

/** Prvky nakreslené od začátku úprav (bez otvorů – jdou se stěnou – a bez kopií v jiných instancích). */
export function drawnSince(base: Model, now: Model): Id[] {
  const fresh = <T>(a: Readonly<Record<Id, T>>, b: Readonly<Record<Id, T>>) =>
    Object.keys(b).filter((id) => !(id in a));
  return [
    ...fresh(base.elements, now.elements),
    ...fresh(base.rooms, now.rooms),
    ...fresh(base.dimensions, now.dimensions),
    ...fresh(base.electroElements, now.electroElements),
    ...fresh(base.slabOpenings, now.slabOpenings),
    ...fresh(base.planLevelDims, now.planLevelDims),
  ].filter((id) => !topGroupOf(now, id));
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
  const ids = new Set([...pickable(s.model, e.groupId), ...drawnSince(e.base, s.model)]);
  for (const o of Object.values(s.model.openings)) if (ids.has(o.hostId)) ids.add(o.id);
  return ids;
}

/** Parametr `groups` pro selection.copy / copyArray podle poslední volby Propojená / Samostatná. */
export function groupCopyParam(s: Session): { groups?: 'linked' | 'independent' } {
  if (!selectedGroups(s).length) return {};
  return { groups: groupUi(s).linked ? 'linked' : 'independent' };
}
