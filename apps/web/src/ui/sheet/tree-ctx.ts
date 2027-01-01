// Společné věci stromu výkresů (SheetTree.tsx) pro jeho složky, výkresy a kresby: vlastnosti, sbalení a nabídka.
import { orderedSheets, type Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { isOpen, setOpen, type Defaults } from '../content-list/list-state.ts';
import type { MenuEntry } from '../content-list/menu.tsx';

/** Výkres, složka nebo kresba, jejíž název se právě přepisuje, a její změna. */
export type Renaming = readonly [Id | null, (id: Id | null) => void];

export interface TreeProps {
  readonly s: Session;
  readonly selected: Id | null;
  /** Složka vybraná pro nový výkres. */
  readonly folder?: Id | null;
  /** Kresba označená na otevřeném výkresu (panel Obsah). */
  readonly drawing?: Id | null;
  /** Klik na výkres, nebo na kresbu pod ním. */
  readonly onPick: (sheetId: Id, folderId: Id | null, drawingId?: Id) => void;
  readonly onOpen: (sheetId: Id) => void;
  readonly onPickFolder?: (folderId: Id | null) => void;
  /** Nový prázdný výkres; vrátí ho, aby se hned nabídl název. */
  readonly onNew?: () => Id | undefined;
  /** Sloupec Organizátoru: výchozí je rozbalený, pod seznamem je místo pro nový výkres. */
  readonly org?: boolean;
  /** Otevřel se pohled nebo výkres: Organizátor ho nesmí zakrývat. */
  readonly opened?: () => void;
  /** Přepis názvu řídí okno (nový výkres z jeho tlačítka); jinak si ho drží strom. */
  readonly rename?: Renaming;
}

export interface TreeCtx extends TreeProps {
  readonly renaming: Id | null;
  readonly setRenaming: (id: Id | null) => void;
  readonly openMenu: (
    anchor: HTMLElement,
    label: string,
    items: (submenu: (items: readonly MenuEntry[]) => void) => readonly MenuEntry[],
  ) => void;
}

type Place = Pick<TreeProps, 's' | 'org'>;

const scope = (p: Place) => (p.org ? 'org-sheets' : 'sheets');
const defaults = (p: Place): Defaults => ({ all: !!p.org, keys: new Set() });

export const sheetOpen = (p: Place, id: Id): boolean => isOpen(p.s, scope(p), id, defaults(p));

/** Rozbalí nebo sbalí výkresy; stav si pamatuje prohlížeč, zvlášť pro Organizátor a pro panel. */
export const openSheets = (p: Place, ids: readonly Id[], on: boolean) => setOpen(p.s, scope(p), ids, on);

export const allSheetIds = (s: Session): Id[] => orderedSheets(s.model).map((x) => x.id);
