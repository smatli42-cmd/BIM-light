// Stránka Popsat slovy v panelu podhledu (docs/navrh-podhledy, stav #ai): text, běh AI a poslední návrh. Stav
// rozhraní mimo model; návrh píše ai/ceiling-words.ts příkazem ceiling.compose jako jeden krok Zpět.
import type { Ceiling, Id, Model } from '@bim-light/core';
import { flag } from '../flags.ts';
import { pickedKey, setCeilingTab } from './ceiling-tab.ts';
import { undoStep } from './history.ts';
import type { Session } from './session.ts';

export interface CeilingWords {
  readonly ceilingId: Id;
  /** Co bylo vybrané při otevření; jiný klik stránku zavře. null = zavřená. */
  key: string | null;
  text: string;
  running: boolean;
  /** Co AI odpověděla (otázka, co domyslela), nebo proč návrh není. */
  reply: string;
  bad: boolean;
  /** Model hned po zápisu návrhu: dokud platí, jde návrh vrátit nebo nechat. */
  after: Model | null;
}

/** Změnil se podhled během běhu AI, nebo zmizel? */
export const movedOn = (s: Session, p: CeilingWords, was: Model): boolean =>
  JSON.stringify(s.model.ceilings[p.ceilingId]) !== JSON.stringify(was.ceilings[p.ceilingId]);

const pages = new WeakMap<Session, CeilingWords>();

/** Funkce P11 za přepínačem `?flags=podhledy-slovy`. */
export const wordsOn = (): boolean => flag('podhledy-slovy');

/** Otevře stránku vybraného podhledu; rozepsaný text téhož podhledu zůstane. */
export function openWords(s: Session, ceilingId: Id) {
  s.selection.level = null;
  s.selection.edge = null;
  const old = pages.get(s);
  const page =
    old?.ceilingId === ceilingId
      ? old
      : { ceilingId, key: null, text: '', running: false, reply: '', bad: false, after: null };
  page.key = pickedKey(s);
  if (!page.running && !proposed(s, page)) page.reply = '';
  pages.set(s, page);
  s.changed();
}

/** Otevřená stránka podhledu, nebo null. */
export function wordsOf(s: Session, c: Ceiling): CeilingWords | null {
  const p = pages.get(s);
  return p?.ceilingId === c.id && p.key === pickedKey(s) ? p : null;
}

/** Leží v projektu návrh beze změny? Po Zpět nebo ruční úpravě už ne. */
export const proposed = (s: Session, p: CeilingWords): boolean => !!p.after && p.after === s.editor.model;

/** Stránka zůstane otevřená, i když otevření oken výběr obnovilo. */
export function keepWords(s: Session, p: CeilingWords, wasOpen: boolean) {
  if (wasOpen) p.key = pickedKey(s);
}

export const isWordsOpen = (s: Session, p: CeilingWords): boolean => p.key === pickedKey(s);

/** Šipka zpět a Nechat: celý podhled na kartě Přidat. */
export function closeWords(s: Session, p: CeilingWords) {
  p.key = null;
  setCeilingTab(s, 'add');
}

/** Esc zavře otevřenou stránku; true = zpracováno. */
export function escapeWords(s: Session): boolean {
  const c = s.model.ceilings[s.selection.sole('ceilingIds') ?? ''];
  const page = c && wordsOf(s, c);
  if (page) closeWords(s, page);
  return !!page;
}

/** Nechat: návrh už v projektu je, stránka se jen zavře a příště začíná prázdná. */
export function keepDesign(s: Session, p: CeilingWords) {
  Object.assign(p, { after: null, text: '', reply: '' });
  closeWords(s, p);
  s.toast('Hotovo. Každou část upravíte kliknutím.');
}

/** Vrátit: krok Zpět, text zůstane k úpravě. */
export function dropDesign(s: Session, p: CeilingWords) {
  if (!proposed(s, p) || !undoStep(s)) return;
  Object.assign(p, { after: null, reply: '' });
  s.changed();
}
