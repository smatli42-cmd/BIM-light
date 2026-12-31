// Skupiny prvků v rozhraní (pravidla-interakce: Skupiny prvků): klik vybere celou skupinu, Tab / dvojklik
// jeden prvek, Seskupit s názvem (Ctrl+G), Zrušit (Ctrl+Shift+G), režim Upravit skupinu (jeden krok Undo).
// Model mění jen příkazy jádra group.* (stejné jako pro AI); tady je jen stav rozhraní.
import {
  drawnSince,
  leafMembers,
  pickIdsOf,
  topGroupOf,
  UNGROUPED_KEYS,
  type HistoryMark,
  type Id,
  type Model,
} from '@bim-light/core';
import { addPicked } from './assembly-add.ts';
import { confirmAssembly, dissolveSelected, kindOf } from './assembly-group.ts';
import { assemblyWhole } from './assembly-pick.ts';
import { historyChanged, openUndoScope } from './history.ts';
import { blockedByLock } from './edit-lock.ts';
import { uiPick } from './selection.ts';
import type { Session } from './session.ts';

export interface GroupUi {
  /** Okno názvu nové skupiny (Seskupit). */
  /** note = věta pod nadpisem okna, když jde o sestavu (sloučení, sestava do skupiny celá – S2). */
  dialog: { ids: Id[]; name: string; note?: string; assembly?: { memberIds: Id[]; mark: string } } | null;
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

/** Klíče výběru, které skupiny neznají (značka řezu, 2D kresba) – z registru druhů jádra (revize 04-3). */
const UNGROUPED = UNGROUPED_KEYS;

/** Vybraná id všech druhů, které skupiny znají. */
export const selectedIds = (s: Session): Id[] => s.selection.ids(UNGROUPED);

/**
 * Nastaví výběr z id libovolných druhů (klíč výběru určí registr). `keep` = vybrané řezy a 2D kresba
 * zůstanou (Shift – nic se neubere, revize 52-1).
 */
export function selectIds(s: Session, ids: readonly Id[], keep = false) {
  const now = s.selection.byKind();
  const picked = uiPick(pickIdsOf(s.model, ids));
  // Podržené druhy se slučují: krycí deska sestavy (A5) je pracovní deska, kterou skupiny neznají.
  const kept = keep
    ? Object.fromEntries(UNGROUPED.map((k) => [k, [...(now[k] ?? []), ...(picked[k] ?? [])]]))
    : {};
  s.selection.setKinds({ ...picked, ...kept });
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
  const whole = addPicked(s, before, selectedIds(s));
  if (whole) return selectIds(s, whole);
  if (groupUi(s).edit || groupUi(s).suspended) return;
  const now = selectedIds(s);
  const was = new Set(before);
  const added = now.filter((id) => !was.has(id));
  const removed = before.filter((id) => !now.includes(id));
  if (!added.length && !removed.length) return;
  const m = s.model;
  // Skupina, nebo sestava nábytku (A5) – obojí se vybírá celé.
  const wholeOf = (ids: readonly Id[]) =>
    ids.flatMap((id) => {
      const g = topGroupOf(m, id);
      return g ? pickable(m, g) : (assemblyWhole(m, id) ?? []);
    });
  const drop = new Set(toggle ? wholeOf(removed) : []);
  const add = wholeOf(toggle ? added : now).filter((id) => !drop.has(id) && !now.includes(id));
  if (!drop.size && !add.length) return;
  selectIds(s, [...now.filter((id) => !drop.has(id)), ...add], true);
}

/** Ctrl+G / Seskupit: otevře okno s názvem. */
export function startGroup(s: Session): boolean {
  const ids = selectedIds(s);
  if (!ids.length) return false;
  const k = kindOf(s, ids, groupUi(s).edit?.groupId);
  // Se sestavou ve výběru řekne okno, že sestava půjde do skupiny celá (navrh-skupina-sestava 3.1).
  const note = k.assemblyIds?.length ? { note: k.reason } : {};
  if (k.kind === 'assembly' && k.mark) {
    const assembly = { memberIds: [...k.memberIds], mark: k.mark };
    groupUi(s).dialog = { ids, name: 'Nábytková sestava', assembly };
    s.changed();
    return true;
  }
  const used = new Set(Object.values(s.model.groupTypes).map((t) => t.name));
  let n = 1;
  while (used.has(`Skupina ${n}`)) n++;
  groupUi(s).dialog = { ids, name: `Skupina ${n}`, ...note };
  s.changed();
  return true;
}

export function confirmGroup(s: Session, name: string) {
  const d = groupUi(s).dialog;
  groupUi(s).dialog = null;
  if (d?.assembly) return confirmAssembly(s, d.assembly.memberIds, name);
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
  if (!groups.length) return dissolveSelected(s);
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
  // Pod dávkou AI by Zrušit vrátilo i její změny (RD-28).
  if (blockedByLock(s)) return;
  if (groupUi(s).edit) finishEdit(s, true);
  // Zpět v režimu úprav se zastaví na vstupu; Hotovo / Zrušit pracují s touž značkou (revize 04-1).
  const start = openUndoScope(s, 'group-edit', () => groupUi(s).edit !== null);
  groupUi(s).edit = { groupId, start, base: s.model };
  s.selection.clear();
  s.changed();
}

export function finishEdit(s: Session, ok: boolean) {
  const e = groupUi(s).edit;
  // Konec úprav skupiny přepisuje historii – ne pod otevřenou dávkou AI (navrh-most-nazivo RC 2).
  if (!e || blockedByLock(s)) return;
  // Co se v režimu úprav nakreslilo, patří skupině (Revit; skupiny-rozbor 10). Druhy bere jádro z registru
  // (revize 04-3): i schodiště – jeho zábradlí a otvor ve stropě jdou s ním.
  const fresh = ok && s.model.groups[e.groupId] ? drawnSince(e.base, s.model, e.groupId) : [];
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
  const drawn = drawnSince(e.base, s.model, e.groupId).flatMap((id) =>
    s.model.groups[id] ? pickable(s.model, id) : [id],
  );
  const ids = new Set([...pickable(s.model, e.groupId), ...drawn]);
  for (const o of Object.values(s.model.openings)) if (ids.has(o.hostId)) ids.add(o.id);
  return ids;
}

/** Parametr `groups` pro selection.copy / copyArray podle poslední volby Propojená / Samostatná. */
export function groupCopyParam(s: Session): { groups?: 'linked' | 'independent' } {
  if (!selectedGroups(s).length) return {};
  return { groups: groupUi(s).linked ? 'linked' : 'independent' };
}
