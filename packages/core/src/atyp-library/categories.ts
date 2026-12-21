// Kategorie knihovny nábytku (maketa docs/maketa-moje-atypy.md bod 2, A5b-1): pět výchozích (Skříně, Stoly,
// Sestavy, Kuchyň spodní, Kuchyň horní) a vlastní složky. Položka bez kategorie patří podle druhu.
import type { AtypKind } from './types.ts';

export const DEFAULT_CATEGORIES = ['Skříně', 'Stoly', 'Sestavy', 'Kuchyň spodní', 'Kuchyň horní'] as const;

const BY_KIND: Readonly<Record<AtypKind, string>> = {
  cabinet: 'Skříně',
  table: 'Stoly',
  assembly: 'Sestavy',
};

/** Kategorie nové položky podle druhu (Skříně / Stoly / Sestavy). */
export const defaultCategory = (kind: AtypKind): string => BY_KIND[kind];

/** Všechny kategorie: výchozí, pak vlastní a použité v položkách (bez opakování, v pořadí vzniku). */
export function libraryCategories(
  custom: readonly string[],
  entries: readonly { readonly category: string }[] = [],
): string[] {
  const all = [...DEFAULT_CATEGORIES, ...custom, ...entries.map((e) => e.category)];
  return [...new Set(all.map((c) => c.trim()).filter(Boolean))];
}

export const isDefaultCategory = (name: string) => (DEFAULT_CATEGORIES as readonly string[]).includes(name);

/** Volný název: „Název“, jinak „Název (2)“, „Název (3)“… (jako kopie mezi projekty). */
export function freeName(taken: readonly string[], name: string): string {
  const base = name.trim().replace(/ \(\d+\)$/, '');
  if (!taken.includes(name.trim())) return name.trim();
  for (let i = 2; ; i++) if (!taken.includes(`${base} (${i})`)) return `${base} (${i})`;
}
