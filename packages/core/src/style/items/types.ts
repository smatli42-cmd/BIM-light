// Položky kresby a významy čar (návrh nastavení zobrazení 2026-12-08, část 2; etapa NZ1). Položka kresby =
// pojmenovaná část kresby prvku („Stěna › nad rovinou řezu“), význam čáry = co čára znamená (z něj položka
// bere pero a typ čáry, dokud nemá vlastní). Obojí jsou data: katalog je v kódu, hodnoty v projektu a stylu.
import type { Stroke } from '../../drawing/primitives.ts';
import type { LineType } from '../../line-type/library.ts';
import type { ElementKind } from '../../rules/kind-types.ts';
import type { PaperSizes } from '../paper-sizes.ts';

/** Podrobnost kresby (základ 5); od NZ1 jen předloha továrních hodnot položek. */
export type ItemDetail = 'coarse' | 'medium' | 'fine';

/** Odkaz na pero prvku z funkce grafiky (pero řezu, pohledu, vrstev). */
export type PenRef = 'cut' | 'projection' | 'layer';
export const PEN_REFS = ['cut', 'projection', 'layer'] as const satisfies readonly PenRef[];

/** Klíče významů čar (tabulka v `meanings.ts`). */
export const LINE_MEANING_KEYS = [
  'cut',
  'projection',
  'layer',
  'above',
  'hidden',
  'axis',
  'sectionPlane',
  'boundary',
  'stairs',
  'stairsAbove',
  'stairsHidden',
] as const;
export type LineMeaningKey = (typeof LINE_MEANING_KEYS)[number];

/** Význam čáry jako data: pero (číslo, nebo pero prvku) a typ čáry (typ, nebo „podle prvku“). */
export interface LineMeaning {
  readonly pen: number | PenRef;
  readonly lineType: LineType | 'element';
}

export type LineMeanings = Readonly<Record<LineMeaningKey, LineMeaning>>;
/** Přepis významů čar ve stylu: jen to, co má styl jinak. */
export type LineMeaningOverrides = Partial<Readonly<Record<LineMeaningKey, Partial<LineMeaning>>>>;

export type OptionValue = string | number | boolean | readonly string[];

/** Výchozí velikost z velikostí na papíře projektu (základ 29): první zadaná z `sizes`, krát `times`. */
export interface PaperDefault {
  readonly sizes: readonly (keyof PaperSizes)[];
  readonly times?: number;
}

/** Popis vlastní volby položky (základ 15): z něj vzniká pole v okně, kontrola příkazu i schéma balíčku. */
export interface ItemOption {
  readonly label: string;
  readonly description: string;
  /**
   * Výčet hodnot (první podoba volby), s `list` seznam hodnot v pořadí; u čísla `min` / `max`; `text` = krátký
   * text, `font` = jméno písma (prázdné = písmo výkresu); bez obojího = ano / ne.
   */
  readonly enum?: readonly string[];
  /** Česká jména hodnot výčtu (okno, nápověda); chybí = hodnota sama. */
  readonly names?: Readonly<Record<string, string>>;
  readonly type?: 'number' | 'boolean' | 'text' | 'font';
  /** Hodnota = vybrané hodnoty výčtu v pořadí (údaje razítka místnosti). */
  readonly list?: boolean;
  readonly min?: number;
  readonly max?: number;
  /** Jen celé číslo (počet desetinných míst). */
  readonly integer?: boolean;
  /** Výchozí hodnotu dají velikosti na papíře projektu; hodnota v `defaults` platí, když v projektu chybí. */
  readonly paper?: PaperDefault;
}

/** Hodnota položky v jednom patře; co chybí, bere se z nižšího patra. */
export interface ItemValue {
  readonly visible?: boolean;
  /** Jiný význam čáry než v katalogu. */
  readonly line?: LineMeaningKey;
  readonly pen?: number;
  readonly lineType?: LineType;
  readonly color?: string;
  readonly options?: Readonly<Record<string, OptionValue>>;
}

/** Hodnoty položek podle klíče (styl, místní úprava pohledu, efekt pravidla, přepis prvku). */
export type ItemValues = Readonly<Record<string, ItemValue>>;

/** Zobrazení, ve kterých položka existuje. */
export type ItemViewKind = 'plan' | 'section' | 'elevation';

/** Záznam katalogu: co programátor napíše jednou (návrh 2.2). */
export interface DrawItem {
  readonly key: string;
  /** Druh prvku z registru druhů (rules/), kterému položka patří; `site` = situace (podklady nejsou prvky). */
  readonly kind: ElementKind | 'site';
  /** Skupina v okně Nastavení zobrazení. */
  readonly group: string;
  readonly label: string;
  /** Co položka kreslí (okno, AI, nápověda). */
  readonly description: string;
  readonly views: readonly ItemViewKind[];
  /**
   * Význam čáry, ze kterého položka bere pero a typ čáry. Chybí = položka zatím umí jen „vidět / skrýt“
   * (její generátor čáry ještě nepřevedl – etapy NZ3–NZ6); pero, typ ani barvu pak nastavit nejde.
   */
  readonly line?: LineMeaningKey;
  /** Tovární hodnoty pro tři podrobnosti (základ 5) = dnešní kresba. */
  readonly defaults: Readonly<Record<ItemDetail, ItemValue>>;
  readonly options?: Readonly<Record<string, ItemOption>>;
  /** Další skupiny okna, ve kterých se položka ukazuje také (povrchová šrafa stěny i ve skupině Šrafy). */
  readonly alsoIn?: readonly string[];
  /** Odkud je barva čáry, dokud ji nikdo nenastaví („barva povrchu“); chybí = barva čáry prvku. */
  readonly colorFrom?: string;
  /** Položka jen s volbami, skrýt nejde (písmo a výška textů výkresu). */
  readonly always?: boolean;
  /** Rychlá volba v panelu Vrstvy (dřívější „podprvky kresby“). */
  readonly quick?: boolean;
}

/** Co generátor dostane z `g.item('klíč')`: hotovou čáru a volby. Skrytá položka = null. */
export interface ItemLine {
  readonly stroke: Stroke;
  readonly options: Readonly<Record<string, OptionValue>>;
  /**
   * Šedá z vrstvy šraf (H1c): % prolnutí s bílou pro barvu, kterou generátor vezme odjinud (povrchová šrafa
   * bere barvu z povrchu). `stroke.color` už je prolnutá.
   */
  readonly blend?: number;
  /**
   * Pero / barvu položce výslovně nastavil styl, pravidlo, pohled nebo přepis: má přednost před hodnotou, kterou
   * si generátor bere odjinud (povrchová šrafa z povrchu; Revit: přepis v V/G přebije materiál).
   */
  readonly set?: { readonly pen: boolean; readonly color: boolean };
}

/** Stejná tovární hodnota ve všech podrobnostech. */
export const sameIn = (v: ItemValue): Readonly<Record<ItemDetail, ItemValue>> => ({
  coarse: v,
  medium: v,
  fine: v,
});

const ON: ItemValue = { visible: true };
const OFF: ItemValue = { visible: false };
/** Vidět ve všech podrobnostech. */
export const ALWAYS = sameIn(ON);
/** Skrytá ve všech podrobnostech (zapíná se ve stylu). */
export const NEVER = sameIn(OFF);
/** Hrubá a střední podrobnost ano, jemná ne (vyčernění a kříž průřezu nahradí šrafa materiálu). */
export const UNTIL_MEDIUM = { ...ALWAYS, fine: OFF };
/** Vidět od dané podrobnosti výš (hrubá < střední < jemná). */
export const FROM: Readonly<Record<'medium' | 'fine', Readonly<Record<ItemDetail, ItemValue>>>> = {
  medium: { coarse: OFF, medium: ON, fine: ON },
  fine: { coarse: OFF, medium: OFF, fine: ON },
};
