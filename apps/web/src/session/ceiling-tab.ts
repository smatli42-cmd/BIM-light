// Karta panelu podhledu (maketa: Přidat | Nastavit). Co se vybere kliknutím, otevře se na Nastavit; nový podhled
// a návrat na celý podhled na Přidat. Stav rozhraní mimo model.
import type { Session } from './session.ts';

export type CeilingTab = 'add' | 'set';

const tabs = new WeakMap<Session, { readonly key: string; readonly tab: CeilingTab }>();

/** Co je právě otevřené (podhled, nebo jeho úroveň); nový klik je nový klíč. */
export const pickedKey = (s: Session): string => {
  const id = s.selection.sole('ceilingIds') ?? '';
  const { level } = s.selection;
  // Odznačení a nový výběr téhož podhledu je nové kliknutí, platí pro něj Nastavit.
  return `${s.selection.ceilingRun}|${id}|${level?.ceilingId === id ? level.levelId : ''}`;
};

export function ceilingTab(s: Session): CeilingTab {
  const t = tabs.get(s);
  return t?.key === pickedKey(s) ? t.tab : 'set';
}

/** Karta pro to, co je právě otevřené (podhled, nebo jeho úroveň). */
export function setCeilingTab(s: Session, tab: CeilingTab) {
  tabs.set(s, { key: pickedKey(s), tab });
  s.changed();
}
