// Stav okna Knihovna (maketa docs/maketa-znacky-2d.md, Z2; jen rozhraní, do modelu nepatří): otevřeno,
// karta (Nábytek / Značky 2D), oddíl a kategorie, hledání, velikost dlaždic, zdroj, zvolená značka,
// naposledy použité (jen v sezení) a vložení tažením. Drží se u sezení – okno jde otevřít zkratkou,
// lištou vpravo i z info boxu nástroje Značka.
import type { BlockUnits, Id } from '@bim-light/core';
import type { Session } from './session.ts';

export type LibraryTab = 'furniture' | 'symbols';
export type TileSize = 'small' | 'large';
export type SourceFilter = 'all' | 'builtin' | 'project' | 'office';

export interface LibraryUi {
  readonly open: boolean;
  readonly tab: LibraryTab;
  /** Vybraný oddíl; null = Naposledy použité. */
  readonly kind: BlockUnits | null;
  /** Vybraná kategorie oddílu; null = celý oddíl po kategoriích. */
  readonly category: Id | null;
  readonly query: string;
  readonly size: TileSize;
  readonly source: SourceFilter;
  /** Značka, kterou nástroj Značka vkládá. */
  readonly chosen: Id | null;
  /** Naposledy použité značky (nejnovější první). */
  readonly recent: readonly Id[];
  /** Značka přetažená z okna: další puštění tlačítka ve výkresu ji vloží. */
  readonly drop: boolean;
  /** Info box nástroje Značka (maketa Značky 2D kap. 2): poměr, natočení (°), skupina anotací (null = výchozí). */
  readonly symScale: number;
  readonly symAngle: number;
  readonly symLayer: Id | null;
}

const INITIAL: LibraryUi = {
  open: false,
  tab: 'symbols',
  kind: 'paper',
  category: null,
  query: '',
  size: 'large',
  source: 'all',
  chosen: null,
  recent: [],
  drop: false,
  symScale: 1,
  symAngle: 0,
  symLayer: null,
};

/** Kolik naposledy použitých značek si okno pamatuje. */
export const RECENT_MAX = 8;

const states = new WeakMap<Session, LibraryUi>();

export const libraryUi = (s: Session): LibraryUi => states.get(s) ?? INITIAL;

export function setLibraryUi(s: Session, patch: Partial<LibraryUi>) {
  states.set(s, { ...libraryUi(s), ...patch });
  s.changed();
}

export const openLibrary = (s: Session, tab: LibraryTab = libraryUi(s).tab) =>
  setLibraryUi(s, { open: true, tab });

export const closeLibrary = (s: Session) => setLibraryUi(s, { open: false });

/** Značka do naposledy použitých (na začátek, bez opakování). */
export function rememberSymbol(s: Session, blockId: Id) {
  const recent = [blockId, ...libraryUi(s).recent.filter((id) => id !== blockId)].slice(0, RECENT_MAX);
  setLibraryUi(s, { recent, chosen: blockId });
}

/**
 * Výběr značky z okna (rozhodnutí 1 makety): okno se zavře, značka visí na kurzoru (nástroj Značka);
 * `drop` = taženo, vloží ji puštění tlačítka ve výkresu.
 */
export function chooseSymbol(s: Session, blockId: Id, drop = false) {
  setLibraryUi(s, { open: false, chosen: blockId, drop });
  if (s.tool.id !== 'symbol') s.setTool('symbol');
}
