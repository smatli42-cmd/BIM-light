// Editor celé sestavy nábytku v pracovním okně (A5d): záložka „Sestava A05“, ve které
// jsou čelo, řez kusem, půdorys a 3D všech kusů i společných dílů. Dvojklik na kus otevře jeho editor ve stejné
// záložce („Sestava A05 › A05.2“, tlačítko „← Sestava A05“ vrátí celou sestavu). Okno drží jen odkazy.
import { assemblyOfMember, assemblyPickIds, type FurnitureAssembly, type Id } from '@bim-light/core';
import { asmDimHint } from './assembly-dim-tool.ts';
import type { BoxOp } from '../interaction/tools/select/box-op.ts';
import { dropSoft } from './assembly-soft-ref.ts';
import { asmToolHint, rangeClick } from './assembly-tool.ts';
import type { Session } from './session.ts';
import { currentTab, showPlanTab } from './tabs.ts';
import { is3DFocused } from '../view3d/state.ts';
import { leave3D } from './windows.ts';

/** Kus nebo společný díl vybraný v editoru sestavy (podle sestavy; null = nic). */
const picked = new Map<Id, Id | null>();

export const assemblyPick = (aId: Id): Id | null => picked.get(aId) ?? null;

/** Celá vybraná sestava (členové + společné díly, nic jiného); jinak null. */
export function selectedAssembly(s: Session): FurnitureAssembly | null {
  const ids = s.selection.ids();
  const first = ids.flatMap((id) => assemblyOfMember(s.model, id) ?? [])[0];
  if (!first) return null;
  const whole = assemblyPickIds(s.model, first);
  return whole.length === ids.length && whole.every((id) => ids.includes(id)) ? first : null;
}

/** Další kusy vybrané s Ctrl / Shift (S3: Pracovní deska nad vybranými skříňkami); poslední je `picked`. */
const more = new Map<Id, readonly Id[]>();

/** Všechny vybrané kusy / díly / desky editoru sestavy. */
export const assemblyPicks = (aId: Id): readonly Id[] => {
  const one = picked.get(aId);
  return one ? [...(more.get(aId) ?? []), one] : [];
};

/** Vybere kus / společný díl v editoru sestavy (výběr v modelu zůstane celá sestava – vlastnosti sestavy). */
export function setAssemblyPick(s: Session, aId: Id, id: Id | null) {
  dropSoft(s, aId);
  // Rozdělaný společný díl „od kusu do kusu“ si klik na kus vezme (menu nábytku E6).
  const made = rangeClick(s, aId, id);
  picked.set(aId, made === undefined ? id : made);
  more.delete(aId);
  s.changed();
}

/** Zruší výběr kusů, protože ho převzal panel nebo nástroj čalounění (assembly-soft.ts). */
export function clearAssemblyPicks(aId: Id) {
  picked.set(aId, null);
  more.delete(aId);
}

function setPicks(s: Session, aId: Id, next: readonly Id[]) {
  dropSoft(s, aId);
  picked.set(aId, next[next.length - 1] ?? null);
  more.set(aId, next.slice(0, -1));
  s.changed();
}

/** Ctrl / Shift + klik: přidá kus k výběru, nebo ho z výběru vyjme. */
export function toggleAssemblyPick(s: Session, aId: Id, id: Id | null) {
  const all = assemblyPicks(aId);
  if (!id) return;
  setPicks(s, aId, all.includes(id) ? all.filter((x) => x !== id) : [...all, id]);
}

/** Smazaná položka (deska, kus) z výběru zmizí, ať „Vybráno N“ a další Ctrl+klik počítají jen to, co je. */
export function dropAssemblyPick(s: Session, aId: Id, id: Id) {
  const all = assemblyPicks(aId);
  if (all.includes(id))
    setPicks(
      s,
      aId,
      all.filter((x) => x !== id),
    );
}

/** Výběr oknem (standard-rucni-kresleni 2.7a): bez klávesy nahradí, Shift přidá, Ctrl odebere. */
export function boxAssemblyPick(s: Session, aId: Id, ids: readonly Id[], op: BoxOp) {
  const all = assemblyPicks(aId);
  if (op === 'replace') return setPicks(s, aId, ids);
  if (op === 'add') return setPicks(s, aId, [...all, ...ids.filter((id) => !all.includes(id))]);
  setPicks(
    s,
    aId,
    all.filter((id) => !ids.includes(id)),
  );
}

/** Otevře editor sestavy v okně, ve kterém se pracuje. */
export function openAssemblyEditor(s: Session, id: Id) {
  const a = s.model.furnitureAssemblies[id];
  if (!a) return;
  leave3D(s, s.viewId);
  s.menu = null;
  s.selection.only('cabinetIds', assemblyPickIds(s.model, a));
  showPlanTab(s, s.active, { kind: 'assembly', id });
}

/** Sestava, jejíž editor okno ukazuje (i s otevřeným kusem); smazaná sestava = zase půdorys. */
export function windowAssembly(s: Session, index: number): FurnitureAssembly | null {
  const w = s.windows[index];
  const t = w && currentTab(s, w);
  return (t?.kind === 'assembly' && s.model.furnitureAssemblies[t.id]) || null;
}

/** Sestava v aktivním okně bez otevřeného kusu (mění se podle ní paleta, info box a spodní lišta); jinak null. */
export function editedAssembly(s: Session): FurnitureAssembly | null {
  const w = s.windows[s.active];
  return w && !w.cabinetEditorId && !is3DFocused(s) ? windowAssembly(s, s.active) : null;
}

/** Právě se táhne konec společného dílu (nápověda spodní lišty, stav s3 makety). */
let endDragging = false;
export function setEndDragging(s: Session, on: boolean): void {
  if (endDragging === on) return;
  endDragging = on;
  if (!on) live = null;
  s.changed(); // spodní lišta přepne nápovědu i po puštění myši
}

/** Živé hodnoty tahu konce pro panel (maketa s3: pole Odsazení se mění během tahu, záhlaví ukáže délku). */
export interface EndLive {
  readonly id: Id;
  readonly end: 'start' | 'end';
  readonly offset: number;
  readonly length: number;
}
let live: EndLive | null = null;
export const endLive = (): EndLive | null => live;
/** Překreslí jen při změně zaokrouhlených čísel (riziko A5c-1: tah nesmí přepočítávat sestavu). */
export function setEndLive(s: Session, v: EndLive | null): void {
  if (live?.offset === v?.offset && live?.length === v?.length && live?.end === v?.end) return;
  live = v;
  s.changed();
}

/** Nápověda spodní lišty v editoru sestavy podle výběru (stavy s1–s3 makety A5d). */
export function assemblyHint(s: Session, a: FurnitureAssembly): string {
  const dim = asmDimHint(a.id) ?? asmToolHint(a.id);
  if (dim) return dim;
  if (endDragging) return 'Táhni konec dílu. Číslo + Enter zadá odsazení, Tab přepne pole, Esc zruší.';
  const n = assemblyPicks(a.id).length;
  if (n > 1)
    return `Vybráno ${n} – „+ Pracovní deska“ dá desku přes vybrané skříňky; Ctrl / Shift + klik přidá nebo ubere, Esc zruší výběr.`;
  const id = assemblyPick(a.id);
  const c = id ? s.model.cabinets?.[id] : null;
  if (!c) return 'Klik vybere kus nebo společný díl (Ctrl / Shift přidá, tah okno), dvojklik kus otevře.';
  if (c.shared) return `Vybrán díl ${c.mark} – v půdorysu táhni úchop konce; Esc zruší výběr.`;
  return `Vybrán kus ${c.mark} – dvojklik nebo „Otevřít kus“ otevře editor kusu; Esc zruší výběr.`;
}

/** Dvojklik na kus: jeho editor ve stejné záložce sestavy. */
export function openAssemblyPiece(s: Session, cabId: Id) {
  const w = s.windows[s.active];
  if (!w || !s.model.cabinets?.[cabId]) return;
  w.cabinetEditorId = cabId;
  s.selection.only('cabinetIds', [cabId]);
  s.changed();
}

/** „← Sestava A05“: zpět na celou sestavu. */
export function backToAssembly(s: Session, index = s.active) {
  const w = s.windows[index];
  const a = windowAssembly(s, index);
  if (!w || !a) return;
  const was = w.cabinetEditorId;
  w.cabinetEditorId = null;
  if (was) picked.set(a.id, was);
  s.selection.only('cabinetIds', assemblyPickIds(s.model, a));
  s.changed();
}

/** Štítek záložky: „Nábytková sestava A05“, s otevřeným kusem „Nábytková sestava A05 › A05.2“. */
export function assemblyTabLabel(s: Session, id: Id, cabId?: Id | null): string {
  const a = s.model.furnitureAssemblies[id];
  const c = cabId ? s.model.cabinets?.[cabId] : null;
  return `Nábytková sestava ${a?.mark ?? ''}${c ? ` › ${c.mark}` : ''}`;
}
