// Stav nápovědy na obrazovce (rozhodnutí 2026-11-30, návrh nápovědy 9 bod 1: panel v pravé liště).
// Mimo model, drží se vedle Session. Adresa `?napoveda=<id>` otevře panel nápovědy na stránce hned po startu.
import type { Session } from '../session/session.ts';
import { HOME_PAGE } from './pages.ts';

export const HELP_PARAM = 'napoveda';
/** `?napoveda=<id>&okno` = jen nápověda přes celé okno prohlížeče („Otevřít v okně“). */
export const HELP_WINDOW_PARAM = 'okno';

export interface HelpState {
  /** Požadavek otevřít panel nápovědy (zvýší se při každém openHelp; panel ho sleduje). */
  request: number;
  page: string;
  /** Kotva oddílu na stránce (nepovinné). */
  anchor: string;
  /** Historie pro tlačítko Zpět. */
  back: string[];
}

const states = new WeakMap<Session, HelpState>();

/** Stránka z adresy (`?napoveda=steny#metody` → steny). */
export function pageFromUrl(search: string): string | null {
  const v = new URLSearchParams(search).get(HELP_PARAM);
  return v === null ? null : v || HOME_PAGE;
}

const urlPage = () => (typeof location === 'undefined' ? null : pageFromUrl(location.search));

export function helpState(s: Session): HelpState {
  let st = states.get(s);
  if (!st) {
    const page = urlPage();
    st = { request: page ? 1 : 0, page: page ?? HOME_PAGE, anchor: '', back: [] };
    states.set(s, st);
  }
  return st;
}

/** Otevře panel nápovědy na stránce (`id#kotva`). */
export function openHelp(s: Session, target: string = HOME_PAGE) {
  const st = helpState(s);
  const [page = HOME_PAGE, anchor = ''] = target.split('#');
  if (page !== st.page) st.back.push(st.page);
  st.page = page || HOME_PAGE;
  st.anchor = anchor;
  st.request++;
  s.changed();
}

/** Zpět na předchozí stránku. */
export function helpBack(s: Session) {
  const st = helpState(s);
  const prev = st.back.pop();
  if (!prev) return;
  st.page = prev;
  st.anchor = '';
  s.changed();
}

/** Adresa samostatného okna nápovědy (pro druhý monitor). */
export function helpWindowUrl(href: string, page: string): string {
  const url = new URL(href);
  url.search = '';
  url.hash = '';
  url.searchParams.set(HELP_PARAM, page);
  url.searchParams.set(HELP_WINDOW_PARAM, '');
  return url.toString().replace(/okno=$/, 'okno');
}
