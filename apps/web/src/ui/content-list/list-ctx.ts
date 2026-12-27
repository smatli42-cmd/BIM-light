// Společné věci jednoho seznamu Obsahu pro jeho řádky a skupiny (ContentLists.tsx je skládá, Row a Group čtou).
import type { Id } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import type { FolderDrag } from './folder-drag.ts';
import type { Defaults, ListTab } from './list-state.ts';
import type { MenuEntry } from './menu.tsx';
import type { ListGroup, ListItem } from './types.ts';
import type { PickStore } from './use-picking.ts';

/** Výběr víc řádků. */
export interface Picking {
  readonly ids: ReadonlySet<Id>;
  /** `range` = se Shiftem: od posledního vybraného sem, jen řádky, které jsou vidět. */
  readonly toggle: (x: ListItem, at: string, range: boolean) => void;
  readonly toggleAll: (items: readonly ListItem[]) => void;
  /** Vybere jen tento řádek (klik v Organizátoru). */
  readonly only: (x: ListItem, at: string) => void;
  /** Jen tyto řádky (celý kus v Organizátoru). */
  readonly onlyAll: (items: readonly ListItem[]) => void;
}

/** Co má seznam navíc jako sloupec Organizátoru. */
export interface OrgList {
  readonly store: PickStore;
  /** Pohled se právě otevřel: Organizátor ho nesmí zakrývat. */
  readonly opened: () => void;
}

export interface ListCtx {
  readonly s: Session;
  readonly tab: ListTab;
  readonly scope: string;
  readonly query: string;
  readonly defaults: Defaults;
  /** Klíč řádku otevřeného pohledu a jeho název. */
  readonly openKey: string;
  readonly openName: string;
  /** Místo řádku (rowAt), klíč nového pohledu nebo skupiny, jejíž název se právě přepisuje. */
  readonly renaming: string | null;
  readonly setRenaming: (key: string | null) => void;
  readonly picking: Picking | null;
  readonly startPicking: (x: ListItem, at: string) => void;
  /** Tažení pohledů a složek; jen v Pohledech dělených podle složky. */
  readonly drag: FolderDrag | null;
  /** Seznam je sloupec Organizátoru: klik vybírá, řádky jdou táhnout na výkres, výběr platí stále. */
  readonly org: OrgList | null;
  readonly openMenu: (
    anchor: HTMLElement,
    label: string,
    items: (submenu: (items: readonly MenuEntry[]) => void) => readonly MenuEntry[],
  ) => void;
}

/** Výběr v obou seznamech a hromadné úpravy podle makety (OB4); Organizátor (OB5) je potřebuje také. */
export const bulkOn = (): boolean => flag('obsah-hromadne') || flag('obsah-organizator');

/** Jde řádek vybrat? Skupina prvků není pohled a hromadně s ní nejde udělat nic. */
export const canPick = (x: ListItem): boolean => (bulkOn() ? x.kind !== 'groupType' : x.kind === 'view');
export type GroupAction = (g: ListGroup) => preact.ComponentChildren;
