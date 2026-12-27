// Stav levého panelu nábytku (menu nábytku, maketa docs/maketa-menu-nabytku.md 1): záložka Přidat / Nastavit, otevřená
// stránka a hledání. Vybraná věc nabídku zúží – po změně výběru se stránka zavře a záložka se přepne podle druhu
// věci (stránky, které pracují s výběrem, zůstanou). Jen stav rozhraní, neukládá se a nepatří do Zpět.
import {
  frontCellRef,
  isFittingId,
  isLegId,
  isPartPick,
  isRailId,
  itemKindOf,
  pickedProfilePart,
  tableTop,
  FITTING_PREFIX,
  type Board,
  type Cabinet,
  type GridPath,
  type Id,
} from '@bim-light/core';
import { pickedBoardsOf, pickedSpacesOf, pickSpaces } from './cabinet-board.ts';
import type { Session } from './session.ts';

export type MenuTab = 'pridat' | 'nastavit';

/** Druh vybrané věci: podle něj se zúží nabídka. */
export type PickKind =
  | 'prihradka'
  | 'pricka'
  | 'police'
  | 'bok'
  | 'deska'
  | 'celo'
  | 'tyc'
  | 'calouneni'
  | 'kovani'
  | 'grafika'
  | 'nozka'
  | 'podnozS'
  | 'noha'
  | 'lub'
  | 'lista'
  | 'deskaS'
  | 'panel'
  | 'dil'
  | 'mezi';

interface MenuState {
  readonly id: Id;
  readonly tab: MenuTab;
  /** Otevřená stránka (skupina nebo řádek Nastavit); null = přehled. */
  readonly page: string | null;
  readonly query: string;
  /** Otisk výběru, ke kterému stav patří. */
  readonly pick: string;
  /** Výběr si vzala stránka sama (první přihrádka) – s ní zase zmizí. */
  readonly auto?: boolean;
}

/** Stránky, které nastavují vybranou přihrádku nebo čelo, a stránky vybrané desky: výběr je nezavře. */
const OF_SPACE = new Set(['cela', 'vzhled', 'uchytky', 'vestavby', 'posuvne']);
const OF_BOARD = new Set(['vyrezy', 'hrany', 'calouneni', 'kovani', 'grafika']);
/** Tyhle věci otevřou rovnou Nastavit (maketa 1.2). */
const SET_FIRST = new Set<PickKind>([
  ...(['celo', 'tyc', 'calouneni', 'kovani', 'grafika', 'nozka', 'panel', 'dil', 'mezi'] as const),
  ...(['podnozS', 'deskaS', 'noha', 'lub', 'lista'] as const),
]);

/** Stav po skříních: dvě okna vedle sebe s editory dvou skříní si ho nepřepisují. */
const states = new Map<Id, MenuState>();

function put(next: MenuState): MenuState {
  states.set(next.id, next);
  return next;
}

function boardKind(c: Cabinet, b: Board): PickKind {
  if (c.kind === 'table') return b.id === tableTop(c)?.id ? 'deskaS' : b.gen ? 'podnozS' : 'deska';
  if (frontCellRef(b) || b.role === 'door' || b.role === 'drawerFront') return 'celo';
  if (b.orientation === 'front') return 'deska';
  if (b.orientation === 'flat') return 'police';
  return b.gen?.startsWith('bar:') || !b.gen ? 'pricka' : 'bok';
}

/** Díl z profilu: noha a lub stolu, sloup patří k podnoži, zbytek jsou lišty. */
function partKind(c: Cabinet, id: string): PickKind {
  const p = pickedProfilePart(c, id);
  if (p && !p.gen) return 'lista';
  return p?.gen?.startsWith('table:leg:') ? 'noha' : p?.gen?.startsWith('table:rail:') ? 'lub' : 'podnozS';
}

/** Druh první vybrané věci; null = nic není vybrané. */
export function pickKindOf(c: Cabinet): PickKind | null {
  const id = pickedBoardsOf(c.id)[0];
  if (!id) return pickedSpacesOf(c.id).length ? 'prihradka' : null;
  if (isRailId(id)) return 'tyc';
  if (isLegId(id)) return 'nozka';
  if (isFittingId(id)) {
    const f = c.fittings?.find((x) => FITTING_PREFIX + x.id === id);
    return f?.kind === 'upholstery' ? 'calouneni' : f?.kind === 'graphic' ? 'grafika' : 'kovani';
  }
  const item = itemKindOf(id);
  if (item) return item;
  if (isPartPick(id)) return partKind(c, id);
  const b = c.boards.find((x) => x.id === id);
  return b ? boardKind(c, b) : null;
}

const NO_BOARD = new Set<PickKind>([
  ...(['tyc', 'nozka', 'kovani', 'grafika', 'calouneni', 'noha', 'lub', 'lista'] as const),
  ...(['panel', 'dil', 'mezi'] as const),
]);

function survives(page: string | null, kind: PickKind | null): boolean {
  if (!page || !kind) return false;
  if (kind === 'prihradka') return OF_SPACE.has(page);
  if (kind === 'celo' && OF_SPACE.has(page)) return true;
  return OF_BOARD.has(page) && !NO_BOARD.has(kind);
}

/** Stav panelu sladěný s dnešním výběrem. */
export function menuOf(c: Cabinet): MenuState {
  const pick = JSON.stringify([pickedBoardsOf(c.id), pickedSpacesOf(c.id)]);
  const same = states.get(c.id);
  if (same?.pick === pick) return same;
  const kind = pickKindOf(c);
  const page = same && survives(same.page, kind) ? same.page : null;
  const tab = page ? (same?.tab ?? 'pridat') : kind && SET_FIRST.has(kind) ? 'nastavit' : 'pridat';
  return put({ id: c.id, tab, page, query: '', pick });
}

function patch(s: Session, c: Cabinet, p: Partial<Omit<MenuState, 'id' | 'pick'>>) {
  put({ ...menuOf(c), ...p });
  s.changed();
}

export const setMenuTab = (s: Session, c: Cabinet, tab: MenuTab) =>
  patch(s, c, { tab, page: null, query: '' });
export const setMenuQuery = (s: Session, c: Cabinet, query: string) => patch(s, c, { query });
/** Otevře stránku (null = zpět na přehled). */
export function openMenuPage(s: Session, c: Cabinet, page: string | null, tab: MenuTab = menuOf(c).tab) {
  if (!page) dropAutoPick(s, c.id);
  patch(s, c, { page, tab, query: '' });
}

/** Otevře stránku, která nastavuje jednu přihrádku, a sama vybere `path` (nic vybrané nebylo). */
export function openPageWithSpace(s: Session, c: Cabinet, page: string, path: GridPath) {
  openMenuPage(s, c, page, 'pridat');
  pickSpaces(s, c.id, [path]);
  put({ ...menuOf(c), auto: true });
}

/** Zruší výběr, který si vzala stránka, a ne uživatel. */
export function dropAutoPick(s: Session, id: Id) {
  if (states.get(id)?.auto) pickSpaces(s, id, []);
}

/** Je v panelu otevřená stránka? Esc ji zavře dřív, než zruší výběr. */
export const menuPageOpen = (id: Id) => !!states.get(id)?.page;

/** Esc: zavře stránku; vrací, jestli nějaká byla. */
export function closeMenuPage(s: Session, id: Id): boolean {
  const state = states.get(id);
  if (!state?.page) return false;
  dropAutoPick(s, id);
  put({ ...state, page: null });
  s.changed();
  return true;
}
