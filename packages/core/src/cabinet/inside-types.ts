// Vkládání do vnitřku skříně jedním klikem (maketa menu nábytku 1.3 a 2 Vnitřek, schváleno 26. 12. 2026):
// druhy věcí, zadání a výsledek plánu. Plán počítá inside-plan.ts, ukládá ho příkaz cabinet.addInside.
import type { SplitDir } from '../panel-grid/types.ts';
import type { Cabinet } from './types.ts';

export type InsideKind =
  | 'divider'
  | 'fixedShelf'
  | 'shortDivider'
  | 'several'
  | 'shelf'
  | 'shortShelf'
  | 'pullout'
  | 'rail'
  | 'railPair'
  | 'railPullout'
  | 'double'
  | 'boardLeft'
  | 'boardRight'
  | 'boardBoth'
  | 'freeBoard';

export const INSIDE_NAMES: Readonly<Record<InsideKind, string>> = {
  divider: 'Příčka',
  fixedShelf: 'Pevná police',
  shortDivider: 'Příčka v části výšky',
  several: 'Víc desek naráz',
  shelf: 'Nastavitelná police',
  shortShelf: 'Police v části šířky',
  pullout: 'Výsuvná police',
  rail: 'Šatní tyč',
  railPair: 'Dvě tyče nad sebou',
  railPullout: 'Výsuvná tyč',
  double: 'Zdvojená příčka',
  boardLeft: 'Deska vlevo od příčky',
  boardRight: 'Deska vpravo od příčky',
  boardBoth: 'Deska na obě strany příčky',
  freeBoard: 'Volná deska',
};
export const INSIDE_KINDS = Object.keys(INSIDE_NAMES) as readonly InsideKind[];

/** Nejvíc desek naráz (cabinet.splitSpace umí 12 dílů). */
export const MAX_SEVERAL = 11;
/** Délka krátké police a výška krátké příčky (mm), když je nic nezastaví dřív. */
export const SHORT_BOARD = 400;

/** Místo na čele v lokální soustavě skříně: x po šířce zleva, z od spodku (mm). */
export interface InsidePoint {
  readonly x: number;
  readonly z: number;
}

export interface InsideIn {
  readonly kind: InsideKind;
  readonly point: InsidePoint;
  /** Deska vlevo / vpravo / na obě strany: příčka; chybí = nejbližší svislá deska. */
  readonly boardId?: string | undefined;
  /** Víc naráz: počet desek (výchozí 2) a směr (cols = příčky, rows = pevné police). */
  readonly count?: number | undefined;
  readonly dir?: SplitDir | undefined;
}

export interface InsideRect {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}

/** Míra náhledu: h = vodorovná (from / to jsou x, at je z), v = svislá (from / to jsou z, at je x). */
export interface InsideDim {
  readonly dir: 'h' | 'v';
  readonly from: number;
  readonly to: number;
  readonly at: number;
}

export interface InsidePlan {
  /** Skříň po vložení. */
  readonly cabinet: Cabinet;
  /** Nové dílce, šatní tyč jako `rail:<přihrádka>:<tyč>`; poslední se po vložení vybere. */
  readonly created: readonly string[];
  readonly ghosts: readonly InsideRect[];
  readonly dims: readonly InsideDim[];
}
