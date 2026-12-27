// Karta panelu podhledu (maketa: Přidat | Nastavit). Co se vybere kliknutím, otevře se na Nastavit; nový podhled
// a návrat na celý podhled na Přidat. Stav rozhraní mimo model.
import type { Session } from './session.ts';

export type CeilingTab = 'add' | 'set';

const tabs = new WeakMap<Session, { readonly key: string; readonly tab: CeilingTab }>();

const keyOf = (s: Session): string => {
  const id = s.selection.sole('ceilingIds') ?? '';
  const { level } = s.selection;
  return `${id}|${level?.ceilingId === id ? level.levelId : ''}`;
};

export function ceilingTab(s: Session): CeilingTab {
  const t = tabs.get(s);
  return t?.key === keyOf(s) ? t.tab : 'set';
}

/** Karta pro to, co je právě otevřené (podhled, nebo jeho úroveň). */
export function setCeilingTab(s: Session, tab: CeilingTab) {
  tabs.set(s, { key: keyOf(s), tab });
  s.changed();
}
