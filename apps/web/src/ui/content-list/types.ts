// Data seznamů Obsahu (navrh-obsah, varianty Projekt A a Pohledy A): řádek a skupina bez vykreslování. Skládá je
// project-items.ts a view-items.ts z modelu; ovládání řádku podle druhu je v item-actions.ts.
import type { Id, PlacedOn, ViewSort } from '@bim-light/core';
import type { IconName } from '../icons/paths.ts';

export type ItemKind = 'storey' | 'section' | 'roomElevation' | 'view3d' | 'schedule' | 'groupType' | 'view';

/** Co navíc ví řádek v Pohledech. */
export interface ViewFacts {
  /** Měřítko slovy: 1:50, perspektiva. */
  readonly scale: string;
  readonly sheets: readonly PlacedOn[];
  readonly styleId: Id;
  /** Název složky; prázdný = bez složky. */
  readonly folder: string;
  readonly sort: ViewSort;
  readonly room?: string;
}

/** Výkres kusu, ke kterému řádek patří; `short` = název bez jména kusu. */
export interface PieceOf {
  readonly drawingId: Id;
  readonly name: string;
  readonly short: string;
}

export interface ListItem {
  /** `druh:id` – stejný klíč má otevřený pohled (open-item.ts). */
  readonly key: string;
  readonly kind: ItemKind;
  readonly id: Id;
  /** Název v řádku; `full` = celý, srozumitelný i mimo skupinu (patička, bublina, přejmenování). */
  readonly name: string;
  readonly full: string;
  readonly icon: IconName;
  readonly testid: string;
  /** Označení pohledu fasády („1  Jižní“). */
  readonly mark?: string;
  /** Údaj vpravo: výška podlaží, počet instancí skupiny. */
  readonly note?: string;
  /** Mezinadpis (účel řezu, druh pohledu bez složky); ukáže se nad prvním řádkem, který ho má. */
  readonly head?: string;
  /** Další slova pro hledání. */
  readonly words?: string;
  readonly inViews?: boolean;
  readonly piece?: PieceOf;
  readonly view?: ViewFacts;
}

export interface ListGroup {
  readonly key: string;
  readonly title: string;
  readonly icon?: IconName;
  /** Tlumený dodatek za názvem (počet stejných kusů). */
  readonly suffix?: string;
  readonly items: readonly ListItem[];
  /** Podskupiny (kusy nábytku). */
  readonly groups?: readonly ListGroup[];
  /** Ukázat i prázdnou (dá se v ní něco založit). */
  readonly keep?: boolean;
  readonly drawingId?: Id;
  /** Id složky Pohledů: jde ji přejmenovat, posunout a zrušit. */
  readonly folder?: string;
}

/** Název pohledu uvnitř svého kusu: „N01 Linka – bok zleva“ → „bok zleva“; přejmenovaný celý, po přejmenování kusu krátký. */
export const inPiece = (p: Pick<PieceOf, 'name' | 'short'>, full: string): string =>
  full.startsWith(`${p.name} – `) ? full.slice(p.name.length + 3) : p.short;

export const itemKey = (kind: string, id: Id): string => `${kind}:${id}`;

/** Místo řádku v seznamu: pohled na výkresech ve dvou složkách je při dělení podle výkresu v seznamu dvakrát. */
export const rowAt = (group: string, key: string): string => `${group}>${key}`;

export interface PlacedRow {
  readonly at: string;
  readonly item: ListItem;
}

/** Řádky, které jsou vidět: jen z rozbalených skupin. */
export const visibleRows = (groups: readonly ListGroup[], open: (key: string) => boolean): PlacedRow[] =>
  groups.flatMap((g) =>
    open(g.key)
      ? [
          ...visibleRows(g.groups ?? [], open),
          ...g.items.map((item) => ({ at: rowAt(g.key, item.key), item })),
        ]
      : [],
  );

/** Všechny řádky skupiny i s podskupinami. */
export const allItems = (g: ListGroup): readonly ListItem[] =>
  g.groups ? [...g.items, ...g.groups.flatMap(allItems)] : g.items;

/** Klíče skupin i podskupin. */
export const allKeys = (groups: readonly ListGroup[]): string[] =>
  groups.flatMap((g) => [g.key, ...allKeys(g.groups ?? [])]);

/** Klíče skupin, které k řádku vedou (skupina, kus). */
export function pathTo(groups: readonly ListGroup[], key: string): string[] {
  for (const g of groups) {
    if (g.items.some((x) => x.key === key)) return [g.key];
    const sub = pathTo(g.groups ?? [], key);
    if (sub.length) return [g.key, ...sub];
  }
  return [];
}

/** 1 pohled, 2 pohledy, 5 pohledů. */
export const plural = (n: number, one: string, few: string, many: string): string =>
  `${n} ${n === 1 ? one : n > 1 && n < 5 ? few : many}`;
/** 1 prvek, 2 prvky, 5 prvků. */
export const elementsWord = (n: number): string => plural(n, 'prvek', 'prvky', 'prvků');
export const viewsWord = (n: number): string => plural(n, 'pohled', 'pohledy', 'pohledů');
