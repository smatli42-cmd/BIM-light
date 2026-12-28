// Blok Editoru 2D (návrh Editor 2D -2, části 3.3 a 5; ED2): definice 2D kresby, která není „ve výkrese“ –
// symbol do pohledů, později profil, značka typu předmětu, razítko, detail. IFC IfcTypeProduct s reprezentací
// „Annotation“, AutoCAD BLOCK, Revit rodina. Kresba bloku = obyčejná 2D kresba s vlastníkem `block`
// (jedno jádro, základ 22); blok nese jen název, účel, jednotky, bod vložení a kóty.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { BlockDim } from '../sheet/types.ts';

/** Účel bloku = co se z kresby uloží a jak se kontroluje (návrh 3.3). */
export type BlockPurpose =
  | 'symbol'
  | 'profile'
  | 'boardOutline'
  | 'profilePath'
  | 'itemSymbol'
  | 'titleBlock'
  | 'boardGraphic'
  | 'detail';

/** Účely, které už program umí (ED2: Symbol; další přidají etapy ED5–ED7). */
export const BLOCK_PURPOSES_READY: readonly BlockPurpose[] = ['symbol'];

export const BLOCK_PURPOSE_NAMES: Readonly<Record<BlockPurpose, string>> = {
  symbol: 'Značka',
  profile: 'Profil',
  boardOutline: 'Obrys dílce',
  profilePath: 'Dráha lišty',
  itemSymbol: 'Značka typu předmětu',
  titleBlock: 'Razítko',
  boardGraphic: 'Grafika na dílci',
  detail: 'Detail 2D',
};

/**
 * Jednotky kresby: papír = mm na papíře, v pohledu se násobí měřítkem (Revit obecná poznámka); model = mm
 * skutečnosti (Revit detailní komponenta).
 */
export type BlockUnits = 'paper' | 'model';
export const BLOCK_UNITS: readonly BlockUnits[] = ['paper', 'model'];

export interface Block2D {
  readonly id: Id;
  readonly name: string;
  readonly purpose: BlockPurpose;
  readonly units: BlockUnits;
  /** Bod vložení (mm bloku, osa y nahoru). */
  readonly base: Vec2;
  /** Kóty bloku (k bodům kresby a k bodu vložení); chybí = žádné. */
  readonly dims?: Readonly<Record<Id, BlockDim>>;
  /**
   * Kategorie značky (účel `symbol`; návrh Značky 2D kap. 11, `model.symbolCategories`). Příkazy ji u značky
   * vždy zapíšou; chybí jen u bloků jiných účelů – `blockCategory` pak vrátí Vlastní podle druhu.
   */
  readonly category?: Id;
  /** Směr kresby značky (jen řadí nabídku): shora / pohled. */
  readonly direction?: SymbolDirection;
  /** Blok účelu Značka typu předmětu: čí půdorysnou značku kreslí (návrh Značky 2D kap. 13, Z3). */
  readonly itemSymbol?: BlockItemSymbol;
}

/** Vlastník pracovní kresby značky typu: typ předmětu a podrobnost (směr jen shora, Rozhodl Code 6). */
export interface BlockItemSymbol {
  readonly typeId: Id;
  readonly detail: 'coarse' | 'medium' | 'fine';
}

/**
 * Je blok značka z knihovny 2D? Ostatní účely jsou pracovní kresby svého vlastníka (profil, obrys dílce, dráha
 * lišty, značka typu předmětu) – samy o sobě se nenabízejí ani nepřenášejí.
 */
export const isLibraryBlock = (b: Pick<Block2D, 'purpose'>): boolean =>
  !['profile', 'boardOutline', 'profilePath', 'itemSymbol'].includes(b.purpose);

export type SymbolDirection = 'top' | 'elevation';
export const SYMBOL_DIRECTIONS: readonly SymbolDirection[] = ['top', 'elevation'];
