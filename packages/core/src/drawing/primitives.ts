// Kresba, kterou jádro vrací (základy 4, 11, 32): seznam primitiv v mm modelu.
// Čáry nesou jen číslo pera (tloušťku v mm určí až tabulka per a měřítko při vykreslení).
// Texty a šrafy mají velikost v mm na papíře (základ 29). Jádro nezná canvas.
import type { Hatch } from '../hatch/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { ElementKind } from '../rules/kind-types.ts';
import type { LineType } from '../style/types.ts';

export interface Stroke {
  readonly pen: number;
  readonly color: string;
  readonly lineType: LineType;
}

/** Odkud primitivum pochází (pro výběr a „proč to vypadá takhle“). */
export interface PrimitiveSource {
  readonly elementId?: Id;
  readonly dimensionId?: Id;
  /** Role: obrys, vrstva, šrafa, kótovací čára, odkazová čára, číslo kóty… */
  readonly role: string;
}

export type Primitive =
  | {
      readonly kind: 'line';
      readonly points: readonly Vec2[];
      readonly closed: boolean;
      readonly stroke: Stroke;
      readonly source: PrimitiveSource;
    }
  | {
      readonly kind: 'fill';
      readonly polygon: readonly Vec2[];
      readonly color: string;
      readonly transparency: number;
      readonly source: PrimitiveSource;
    }
  | {
      readonly kind: 'hatch';
      readonly polygon: readonly Vec2[];
      /** Definice šrafy (tvar, mm na papíře); primitivum je soběstačné i pro DXF / PDF. */
      readonly hatch: Hatch;
      readonly pen: number;
      readonly lineColor: string;
      /** Výplň pod šrafou; null = bez výplně. */
      readonly fillColor: string | null;
      /** Počátek rastru v souřadnicích modelu (společný pro celý výkres). */
      readonly origin: Vec2;
      /** Křivky pásu přes šířku vrstvy (rodina „band“) v souřadnicích modelu; kresba je jen ořízne. */
      readonly curves?: readonly (readonly Vec2[])[];
      readonly source: PrimitiveSource;
    }
  | {
      /** Obrázek položený do kresby (podklad situace); rohy od levého dolního proti směru hodin (image-frame.ts). */
      readonly kind: 'image';
      readonly polygon: readonly Vec2[];
      /** `data:` adresa JPEG nebo PNG. */
      readonly src: string;
      readonly transparency: number;
      /** Přebarví kresbu průhledného obrázku na jednu barvu (síť s vlastní barvou ve stylu); chybí = jak přišel. */
      readonly tint?: string;
      readonly source: PrimitiveSource;
    }
  | {
      readonly kind: 'text';
      readonly at: Vec2;
      readonly text: string;
      /** Výška písma na papíře (mm), stejná ve všech měřítcích. */
      readonly heightMm: number;
      /** Natočení v radiánech (vždy čitelné zdola nebo zprava). */
      readonly angle: number;
      /** Tučně (číslo místnosti). */
      readonly bold?: boolean;
      /** Kurzíva (text 2D kresby). */
      readonly italic?: boolean;
      /** Jméno rodiny písma (nastavení kót / písmo výkresu stylu); chybí = výchozí písmo výkresu. */
      readonly font?: string;
      /** Prostrkání: mezera navíc za každým znakem (mm na papíře). */
      readonly spacingMm?: number;
      /** Bez lemovky barvy papíru (text na barevném podkladu tabulky). */
      readonly plain?: true;
      /** Kotva textu `at`: levý okraj, střed (výchozí), pravý okraj – písmo zná jen vykreslení. */
      readonly align?: 'left' | 'center' | 'right';
      readonly color: string;
      readonly source: PrimitiveSource;
    };

/**
 * Prvek, který se nepodařilo nakreslit (revize 34-1): kresba ho přeskočila, zbytek podlaží nebo řezu je
 * nakreslený. `kind` je druh z registru druhů (rules/), `id` null = spadla kresba celého druhu.
 */
export interface SkippedItem {
  readonly kind: ElementKind;
  readonly id: Id | null;
  /** Důvod – text chyby, která kresbu prvku zastavila. */
  readonly reason: string;
}

/** Role výplně, která zakryje vše nakreslené před ní i s čarami (podklad čísla, stavba v situaci). */
export const COVER_ROLE = 'podklad';

/** Kresba pohledu: primitiva + měřítko, se kterým byla spočítána. */
export interface Drawing {
  readonly scale: number;
  readonly primitives: readonly Primitive[];
  /** Nevykreslené prvky; kresba půdorysu a řezu ho vrací vždy (prázdný = vše nakresleno). */
  readonly skipped?: readonly SkippedItem[];
}
