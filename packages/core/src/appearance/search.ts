// Hledání a strom povrchů (navrh-povrchove-srafy 4.6): jeden výpočet pro dotaz appearance.list i výběr povrchu
// v aplikaci (editor materiálů, přetření plochy). Hledá slova bez diakritiky v názvu a kategorii.
import type { DisplaySettings } from '../style/types.ts';
import { allAppearances } from './project.ts';
import { APPEARANCE_CATEGORIES, categoryLabel, type Appearance } from './types.ts';

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Povrchy projektu a knihovny, které obsahují všechna slova `q` (a patří do `category`, je-li zadaná). */
export function searchAppearances(display: DisplaySettings, q = '', category?: string): Appearance[] {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return allAppearances(display).filter((a) => {
    if (category && a.category !== category) return false;
    const text = fold(`${a.name} ${categoryLabel(a.category)}`);
    return words.every((w) => text.includes(w));
  });
}

export interface AppearanceBranch {
  readonly label: string;
  readonly leaves: readonly { readonly key: string; readonly label: string; readonly items: Appearance[] }[];
}

/** Strom: skupina (Dřevo) › kategorie (fasády) › povrchy; prázdné kategorie vynechá. */
export function appearanceTree(list: readonly Appearance[]): AppearanceBranch[] {
  const out: { label: string; leaves: AppearanceBranch['leaves'][number][] }[] = [];
  for (const c of APPEARANCE_CATEGORIES) {
    const items = list.filter((a) => a.category === c.key);
    if (!items.length) continue;
    const parent = 'parent' in c ? c.parent : c.label;
    const leaf = { key: c.key, label: 'short' in c ? c.short : c.label, items };
    const last = out[out.length - 1];
    if (last?.label === parent) last.leaves.push(leaf);
    else out.push({ label: parent, leaves: [leaf] });
  }
  return out;
}
