// Popis řádku a dlaždice Knihovny v pravém panelu R6 (docs/STAV-pravy-panel.md): každá dlaždice dodá jen řádky
// a tlačítka dole, seznam, hledání a skupiny jsou společné (Library.tsx, Row.tsx).
import type { ComponentChildren } from 'preact';
import type { Session } from '../../../session/session.ts';
import type { LibraryKind } from '../../../session/side-panel.ts';
import type { IconName } from '../../icons/paths.ts';

export interface LibRow {
  readonly id: string;
  readonly testid: string;
  readonly name: string;
  /** Druh vpravo malým písmem („stěna“, „profil“, „šablona“). */
  readonly note?: string;
  /** Bublina: rozměry, počty, co udělá tažení. */
  readonly title?: string;
  readonly swatch: () => ComponentChildren;
  /** Skupina, která se rozbaluje (povrchy podle kategorie). */
  readonly group?: string;
  /** Podskupina uvnitř skupiny (jen když jich skupina má víc). */
  readonly sub?: string;
  readonly selected?: boolean;
  /** Rozbalené vlastnosti pod řádkem; klik je otevře a zavře. */
  readonly detail?: (() => ComponentChildren) | undefined;
  readonly onClick?: () => void;
  readonly onDblClick?: () => void;
  /** Klik dává kus na kurzor, tažení ho vloží puštěním (společné s oknem Knihovna). */
  readonly onTake?: (e: PointerEvent) => void;
  /** Tažení na plochu ve 3D. */
  readonly onDragStart?: (e: DragEvent) => void;
  readonly onDragEnd?: () => void;
  /** Tužka vpravo. */
  readonly edit?: { readonly testid: string; readonly label: string; readonly run: () => void };
}

export interface LibCtx {
  readonly s: Session;
  /** Rozbalený nebo vybraný řádek dlaždice. */
  readonly open: string | null;
  readonly setOpen: (id: string | null) => void;
}

export interface LibKind {
  readonly id: LibraryKind;
  readonly name: string;
  readonly icon: IconName;
  readonly testid: string;
  readonly rows: (c: LibCtx, query: string) => LibRow[];
  /** Tlačítka pod seznamem. */
  readonly foot: (c: LibCtx) => ComponentChildren;
  /** Věta pod nadpisem dlaždice. */
  readonly hint?: string;
}
