// Společné věci jednoho seznamu Obsahu pro jeho řádky a skupiny (ContentLists.tsx je skládá, Row a Group čtou).
import type { Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { FolderDrag } from './folder-drag.ts';
import type { Defaults, ListTab } from './list-state.ts';
import type { MenuEntry } from './menu.tsx';
import type { ListGroup, ListItem } from './types.ts';

/** Výběr víc řádků v Pohledech; vybrat jdou jen uložené pohledy (hromadné úpravy, dnešní ViewBulk). */
export interface Picking {
  readonly ids: ReadonlySet<Id>;
  /** `range` = se Shiftem: od posledního vybraného sem, jen řádky, které jsou vidět. */
  readonly toggle: (x: ListItem, at: string, range: boolean) => void;
  readonly toggleAll: (items: readonly ListItem[]) => void;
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
  readonly openMenu: (
    anchor: HTMLElement,
    label: string,
    items: (submenu: (items: readonly MenuEntry[]) => void) => readonly MenuEntry[],
  ) => void;
}

export const canPick = (x: ListItem): boolean => x.kind === 'view';
export type GroupAction = (g: ListGroup) => preact.ComponentChildren;
