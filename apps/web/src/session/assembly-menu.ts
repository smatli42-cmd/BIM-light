// Stav levého panelu sestavy (menu nábytku E6, maketa docs/maketa-menu-nabytku.md): záložka, stránka, hledání a druh
// vybrané věci. Stejná pravidla jako panel skříně (cabinet-menu.ts): změna výběru stránku zavře a přepne záložku.
// Jen stav rozhraní, neukládá se.
import { itemPickKind, faceOf, type FurnitureAssembly, type Id } from '@bim-light/core';
import { assemblyPicks } from './assembly-editor.ts';
import { softItem, softTool } from './assembly-soft.ts';
import type { MenuTab } from './cabinet-menu.ts';
import type { Session } from './session.ts';

/** Vybraná věc: kus, víc kusů, společný díl, pracovní deska, věc na ní, čalounění. */
export type AsmKind = 'kus' | 'vice' | 'spolecny' | 'deska' | 'naDesce' | 'calouneni' | 'dil';

interface State {
  readonly tab: MenuTab;
  readonly page: string | null;
  readonly query: string;
  /** Otisk výběru, ke kterému stav patří. */
  readonly pick: string;
}
const states = new Map<Id, State>();

export function asmKind(s: Session, a: FurnitureAssembly): AsmKind | null {
  const it = softItem(s, a);
  if (it) {
    const kind = itemPickKind(s.model, it);
    if (kind !== 'dil') return 'calouneni';
    const h = faceOf(it)?.host;
    return h && 'worktop' in h ? 'naDesce' : 'dil';
  }
  const ids = assemblyPicks(a.id);
  if (ids.length > 1) return 'vice';
  const id = ids[0];
  if (!id) return null;
  if (s.model.worktops[id]) return 'deska';
  const c = s.model.cabinets[id];
  return c ? (c.shared ? 'spolecny' : 'kus') : null;
}

/** Stránky, které výběr jen zpřesní: seznam kusů a společné díly čekají na další kus, spotřebič jde do kliknuté skříňky,
 *  vzhled a úchytky na vybrané kusy, díl se vymění. */
const KEEP: Readonly<Record<string, readonly (AsmKind | null)[]>> = {
  kusy: ['kus', 'vice', null],
  spolecne: ['kus', 'vice', null],
  vestavby: ['kus'],
  vzhled: ['kus', 'vice', null],
  uchytky: ['kus', 'vice', null],
  aidily: ['kus', 'dil', null],
};
const survives = (page: string | null, kind: AsmKind | null) => !!page && !!KEEP[page]?.includes(kind);

/** Víc kusů jen nabízí, co přes ně natáhnout; ostatní výběr otevře rovnou Nastavit (maketa 1.2). */
const tabFor = (kind: AsmKind | null): MenuTab => (kind && kind !== 'vice' ? 'nastavit' : 'pridat');
const pickOf = (s: Session, a: FurnitureAssembly) =>
  JSON.stringify([assemblyPicks(a.id), softItem(s, a)?.id ?? null]);

export function asmMenuOf(s: Session, a: FurnitureAssembly): State {
  const pick = pickOf(s, a);
  const same = states.get(a.id);
  if (same?.pick === pick) return same;
  const kind = asmKind(s, a);
  // Věc vzatá do ruky výběr zruší, stránka s jejími poli ale zůstane.
  const kept = !!same && ((!kind && !!softTool(s, a)) || survives(same.page, kind));
  const page = kept ? same.page : null;
  const next = { tab: kept ? same.tab : tabFor(kind), page, query: '', pick };
  states.set(a.id, next);
  return next;
}

function patch(s: Session, a: FurnitureAssembly, p: Partial<Omit<State, 'pick'>>) {
  states.set(a.id, { ...asmMenuOf(s, a), ...p });
  s.changed();
}

export const setAsmTab = (s: Session, a: FurnitureAssembly, tab: MenuTab) =>
  patch(s, a, { tab, page: null, query: '' });
export const setAsmQuery = (s: Session, a: FurnitureAssembly, query: string) => patch(s, a, { query });
/** Otevře stránku (null = zpět na přehled). */
export const openAsmPage = (s: Session, a: FurnitureAssembly, page: string | null, tab?: MenuTab) =>
  patch(s, a, { page, query: '', ...(tab && { tab }) });

/** Stránka se seznamem, ze kterého se vybírá: výběr na ní nic nezavře ani neposune. */
export const isAsmList = (page: string | null) => page === 'kusy' || page === 'spolecne';

/** Esc: zavře stránku; vrací, jestli nějaká byla. Na seznamu nejdřív zmizí výběr. */
export function closeAsmPage(s: Session, a: FurnitureAssembly): boolean {
  const page = states.get(a.id)?.page;
  if (!page || (isAsmList(page) && assemblyPicks(a.id).length)) return false;
  openAsmPage(s, a, null);
  return true;
}
