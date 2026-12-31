// Okna fasády zvýrazněná předem, než se jim dá stínění (docs/navrh-venkovni-zaluzie.md, Jak se to ovládá): kurzor na
// tlačítku „okna této fasády“. Stav obrazovky, výběr ani model se nemění.
import type { Id } from '@bim-light/core';
import type { Session } from './session.ts';

const NONE: readonly Id[] = [];
const lit = new WeakMap<Session, readonly Id[]>();

export const facadeLit = (s: Session): readonly Id[] => lit.get(s) ?? NONE;

export function lightFacade(s: Session, ids: readonly Id[] | null) {
  if (!ids && !lit.has(s)) return;
  if (ids) lit.set(s, ids);
  else lit.delete(s);
  s.changed();
}
