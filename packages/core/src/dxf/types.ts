// Čtečka textového DXF (návrh Editor 2D -1, část 7; Značky 2D kap. 9, etapa Z4): společné typy. Jádro dostane
// text souboru, soubor čte aplikace nebo most (základ 13).
import type { DraftShape } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { LineType } from '../style/types.ts';

/** Chyba celého souboru s hláškou pro uživatele (poškozený, binární, DWG, moc velký). */
export class DxfError extends Error {}

/** Dvojice DXF: kód skupiny a hodnota. */
export type Pair = readonly [code: number, value: string];

/** Záznam začínající skupinou 0 (entita, řádek tabulky); VERTEX / ATTRIB jsou u svého rodiče. */
export interface Rec {
  readonly type: string;
  readonly pairs: Pair[];
  readonly children: Rec[];
}

export interface DxfLayer {
  readonly name: string;
  readonly color: string;
  readonly lineType: LineType;
  readonly pen: number | null;
  /** Vypnutá nebo zmrazená hladina (a Defpoints, která se netiskne) se nenačte. */
  readonly hidden: boolean;
  /** Skryje i obsah bloku vloženého do hladiny (zmrazená; vypnutá skryje jen vlastní čáry). */
  readonly frozen?: boolean;
}

export interface DxfBlock {
  readonly name: string;
  readonly base: Vec2;
  readonly records: Rec[];
}

/** Obsah souboru po rozdělení na záznamy. */
export interface DxfFile {
  /** `$INSUNITS`; 0 = neuvedeno. */
  readonly insunits: number;
  readonly layers: ReadonlyMap<string, DxfLayer>;
  /** Bloky podle jména velkými písmeny (DXF jména nerozlišuje). */
  readonly blocks: ReadonlyMap<string, DxfBlock>;
  readonly entities: readonly Rec[];
  /** Soubor nekončí značkou EOF (nedokončené stažení). */
  readonly truncated: boolean;
}

/** Položka kresby po rozložení bloků, v jednotkách výkresu (i výška písma). */
export interface DxfItem {
  readonly shape: DraftShape;
  readonly layer: string;
  /** Barva ve zdroji (#rrggbb); černobílá ACI 7 = černá. */
  readonly color: string;
  /** Pero podle tloušťky ve zdroji (kód 370); null = neuvedeno. */
  readonly pen: number | null;
  readonly lineType: LineType;
}

/** Počty přeskočených entit podle druhu. */
export type Skipped = Readonly<Record<string, number>>;

/** Kandidát na značku: blok, nebo celý výkres (modelový prostor). */
export interface DxfSource {
  /** Jméno bloku; celý výkres = `WHOLE_DRAWING`. */
  readonly block: string;
  readonly items: readonly DxfItem[];
  readonly skipped: Skipped;
  /** Obálka v jednotkách výkresu; null = nic k nakreslení. */
  readonly box: { readonly min: Vec2; readonly max: Vec2 } | null;
  /** Kolikrát je blok vložený přímo ve výkresu. */
  readonly inserted: number;
  /** Proč zdroj nejde načíst (moc čar); jinak chybí. */
  readonly error?: string;
}

/** Jméno modelového prostoru v DXF = celý výkres jako jedna značka. */
export const WHOLE_DRAWING = '*Model_Space';

export interface DxfDrawing {
  readonly insunits: number;
  readonly sources: readonly DxfSource[];
  /** Zdroje předem zaškrtnuté: bloky knihovny výrobce, jinak celý výkres. */
  readonly suggested: readonly string[];
  readonly truncated: boolean;
}

/** Meze souboru: obří soubor dostane hlášku místo zamrznutí programu. */
export const DXF_LIMITS = {
  /** Znaků (bajtů) souboru. */
  size: 20_000_000,
  /** Položek kresby jedné značky. */
  items: 5_000,
  /** Bodů kresby jedné značky. */
  points: 60_000,
  /** Položek všech zdrojů a prošlých záznamů dohromady. */
  total: 60_000,
  visited: 400_000,
  /** Hloubka vnořených bloků. */
  depth: 16,
} as const;
