// Nabídka Nábytek (připomínka uživatele 2026-12-11 / 2, po vzoru Revitu – načtené rodiny po kategoriích):
// druhy nábytku (skříně; židle a stoly zatím bez položek – struktura je připravená), kategorie skříní
// a položky = vestavěné šablony a typy skříní z knihovny projektu. Hledání bez ohledu na diakritiku.
import type { Model } from '../model/types.ts';
import { CABINET_TEMPLATES } from './templates.ts';
import { TABLE_CATEGORIES, TABLE_TEMPLATES } from './table-templates.ts';

export type FurnitureKind = 'cabinet' | 'chair' | 'table';

export interface FurnitureCategory {
  readonly key: string;
  readonly name: string;
}

/** Kategorie skříní; typ bez kategorie patří do Vlastní. */
export const CABINET_CATEGORIES: readonly FurnitureCategory[] = [
  { key: 'wardrobe', name: 'Skříně šatní' },
  { key: 'kitchen-base', name: 'Kuchyňské spodní' },
  { key: 'kitchen-upper', name: 'Kuchyňské horní' },
  { key: 'chest', name: 'Komody' },
  { key: 'shelving', name: 'Police' },
  { key: 'seating', name: 'Lavice' },
  { key: 'counter', name: 'Pulty a desky' },
  { key: 'custom', name: 'Vlastní' },
];
export const CABINET_CATEGORY_KEYS = CABINET_CATEGORIES.map((c) => c.key);
export const DEFAULT_CABINET_CATEGORY = 'custom';

/** Druhy nábytku v nabídce; kategorie u skříní a stolů (A4; židle přijdou později). */
export const FURNITURE_KINDS: readonly {
  kind: FurnitureKind;
  name: string;
  categories: readonly FurnitureCategory[];
}[] = [
  { kind: 'cabinet', name: 'Skříně', categories: CABINET_CATEGORIES },
  { kind: 'chair', name: 'Židle', categories: [] },
  { kind: 'table', name: 'Stoly', categories: TABLE_CATEGORIES },
];

export interface FurnitureItem {
  /** template = šablona skříně (key), type = typ skříně z knihovny (id), table = šablona stolu (A4, key). */
  readonly source: 'template' | 'type' | 'table';
  readonly key: string;
  readonly name: string;
  readonly size: { width: number; height: number; depth: number } | null;
}

export interface FurnitureGroup {
  readonly kind: FurnitureKind;
  readonly name: string;
  readonly categories: readonly (FurnitureCategory & { items: readonly FurnitureItem[] })[];
}

const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function items(m: Model): (FurnitureItem & { category: string })[] {
  const templates = CABINET_TEMPLATES.map((t) => ({
    source: 'template' as const,
    key: t.key,
    name: t.name,
    category: t.category,
    size: { width: t.width, height: t.height, depth: t.depth },
  }));
  const types = Object.values(m.cabinetTypes ?? {}).map((t) => {
    const c = t.body.corpus;
    return {
      source: 'type' as const,
      key: t.id,
      name: t.name,
      // Neznámá kategorie (např. z jiné verze) spadne do Vlastní.
      category:
        t.category && CABINET_CATEGORY_KEYS.includes(t.category) ? t.category : DEFAULT_CABINET_CATEGORY,
      size: c ? { width: c.width, height: c.height, depth: c.depth } : null,
    };
  });
  return [...types, ...templates];
}

const tables = (): (FurnitureItem & { category: string })[] =>
  TABLE_TEMPLATES.map((t) => ({
    source: 'table' as const,
    key: t.key,
    name: t.name,
    category: t.category,
    size: { width: t.width, height: t.height, depth: t.depth },
  }));

/** Nabídka Nábytek: druhy → kategorie → položky; `search` filtruje název položky i kategorie. */
export function furnitureCatalog(m: Model, search = ''): FurnitureGroup[] {
  const q = plain(search.trim());
  const all = items(m);
  return FURNITURE_KINDS.map((k) => ({
    kind: k.kind,
    name: k.name,
    categories: k.categories.map((cat) => {
      const hit = (i: FurnitureItem) => !q || plain(`${i.name} ${cat.name} ${k.name}`).includes(q);
      const from = k.kind === 'cabinet' ? all : k.kind === 'table' ? tables() : [];
      const list = from.filter((i) => i.category === cat.key);
      return { ...cat, items: list.filter(hit).map(({ category: _c, ...i }) => i) };
    }),
  }));
}
