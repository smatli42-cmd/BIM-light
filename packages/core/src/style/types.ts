// Nastavení zobrazení jako data (základy 26–32). Celé jde exportovat a importovat jako JSON (základ 31).
import type { StairSymbol } from '../stair/symbol.ts';
import type { Id } from '../ids/index.ts';
import type { Category } from '../model/categories.ts';
import type { Hatch } from '../hatch/types.ts';
import type { LibraryRef } from '../model/types.ts';
import type { DimensionSettings } from './dimension-settings.ts';
import type { LineType } from '../line-type/library.ts';
import type { ItemValues, LineMeaningOverrides, LineMeanings } from './items/types.ts';

/** Podrobnost kresby (základ 5): hrubá / střední / jemná. */
export type Detail = 'coarse' | 'medium' | 'fine';
/** Typy čar = knihovna `line-type/` (ISO 128-20, vzor v mm na papíře) – nabídka u 2D kresby a pravidel. */
export { LINE_TYPES, type LineType } from '../line-type/library.ts';

/** Šrafa nastavená přímo pravidlem nebo přepisem (ne z materiálu); barvy null = z materiálu. */
export interface HatchEffect {
  /** Id šrafy v projektu (knihovna šraf, základ 34). */
  readonly hatchId: string;
  readonly pen: number;
  readonly lineColor: string | null;
  readonly fillColor?: string | null;
}

/**
 * Efekt grafiky = co se má nastavit; chybějící vlastnost nechá hodnotu z nižšího patra.
 * Tloušťka čáry je vždy jen číslo pera (základ 32).
 */
export interface GraphicEffect {
  readonly visible?: boolean;
  /** Pero obrysu v řezu (řezané konstrukce). */
  readonly cutPen?: number;
  /** Pero čar v pohledu a anotací (kóty). */
  readonly projectionPen?: number;
  /** Pero hranic mezi vrstvami. */
  readonly layerPen?: number;
  readonly lineColor?: string;
  readonly lineType?: LineType;
  /** Plná výplň řezu; null = bez výplně. */
  readonly fillColor?: string | null;
  /**
   * Barva povrchu ve 3D (Archicad „Override Surface“); null = barva materiálu. Oddělená od výplně řezu,
   * aby šedá výplň Studie nezešedila 3D.
   */
  readonly surfaceColor?: string | null;
  /** Průhlednost povrchu ve 3D 0–100 % (Revit: bourání lehce průhledně); null = podle materiálu. */
  readonly surfaceTransparency?: number | null;
  /** Šrafa: z materiálu, žádná, nebo pevně daná. */
  readonly hatch?: 'material' | 'none' | HatchEffect;
  /** Průhlednost 0–100 %. */
  readonly transparency?: number;
  /** Čelní čára u volného konce stěny (plán stěn Z6, Wall End Lines); výchozí zapnuto. */
  readonly endLines?: boolean;
  /** Značka referenční čáry stěny: tenká čerchovaná čára (plán stěn Z6); výchozí vypnuto. */
  readonly refLine?: boolean;
  /** Hodnoty položek kresby prvku (style/items/): pravidlo nebo přepis prvku tak míří na jednu položku. */
  readonly items?: ItemValues;
}

/** Úplná grafika (patro 1 musí určit vše); hodnoty položek se počítají zvlášť (`g.item()`). */
export type ResolvedEffect = Required<Omit<GraphicEffect, 'items'>>;

/** Vrstva: modelová (prvky podle kategorie) nebo anotační = skupina anotací (základ 28). */
export interface Layer {
  readonly id: Id;
  readonly name: string;
  readonly kind: 'category' | 'annotation';
  /** Kategorie prvků, které do vrstvy spadají (jen modelové vrstvy). */
  readonly categories: readonly Category[];
}

export interface LayerState {
  readonly visible: boolean;
  readonly locked: boolean;
}

/** Kombinace vrstev = uložený stav všech vrstev. */
export interface LayerCombination {
  readonly id: Id;
  readonly name: string;
  readonly states: Readonly<Record<Id, LayerState>>;
}

export type PredicateOp = 'eq' | 'neq' | 'in';
export type PredicateValue = string | number | boolean | readonly (string | number)[];

/** Podmínka na vlastnost prvku (kategorie, profese, stav, varianta, typ, materiál…). */
export interface Predicate {
  readonly property: string;
  readonly op: PredicateOp;
  readonly value: PredicateValue;
}

/** Pravidlo grafiky (základ 30): všechny podmínky platí → použij efekt. */
export interface Rule {
  readonly id: Id;
  readonly name: string;
  readonly conditions: readonly Predicate[];
  readonly effect: GraphicEffect;
  /** Vypnuté pravidlo (např. po importu s neznámou vlastností). */
  readonly disabled?: boolean;
}

/** Kombinace přepisů = seřazená pravidla; první v seznamu má přednost. */
export interface OverrideCombination {
  readonly id: Id;
  readonly name: string;
  readonly ruleIds: readonly Id[];
  /** Předvolba fáze pro filtr rekonstrukce pohledu (ne grafický přepis). */
  readonly phase?: boolean;
}

/** Velikosti textů a značek na papíře v mm (základ 29), stejné ve všech měřítcích. */
export interface PaperSizes {
  readonly dimensionText: number;
  readonly labelText: number;
  /** Délka šikmé čárky na konci kóty. */
  readonly dimensionTick: number;
  /** Mezera mezi kótovací čarou a číslem. */
  readonly dimensionTextGap: number;
  /** Mezera mezi prvkem a odkazovou čarou. */
  readonly extensionGap: number;
  /** Přesah odkazové čáry za kótovací čáru. */
  readonly extensionOvershoot: number;
  /** Razítko místnosti: výška čísla, výška ostatních řádků (ČSN 01 3420) a řádkování (× výška textu). */
  readonly roomNumberText: number;
  readonly roomText: number;
  readonly roomLineSpacing: number;
  /** Výška trojúhelníku výškové kóty (ČSN 01 3420: 2,5–3,5 mm, 1:50 obvykle 2,5); chybí = výška popisu. */
  readonly levelMark?: number;
  /** Výška textu výškové kóty (drobný, jako popis místnosti, vzor Arditu); chybí = výška popisu. */
  readonly levelText?: number;
  /** Velikost elektro značky (Ardit 4 mm) a výška popisků označení a výšky; chybí = 4 a 2 mm. */
  readonly electroSymbol?: number;
  readonly electroText?: number;
  /** Velikost křížku počátku spárořezu ve výkresu obkladu; chybí = 4 mm. */
  readonly tileOriginMark?: number;
  /** Rozpiska úprav pod výkresem obkladu: velikost čtverečku vzorku a mezera mezi řádky; chybí = 8 a 2 mm. */
  readonly legendSwatch?: number;
  readonly legendRowGap?: number;
}

/** Všechny klíče velikostí na papíře (schéma balíčku zobrazení, příkaz display.setPaperSizes). */
export const PAPER_SIZE_KEYS = [
  'dimensionText',
  'labelText',
  'dimensionTick',
  'dimensionTextGap',
  'extensionGap',
  'extensionOvershoot',
  'roomNumberText',
  'roomText',
  'roomLineSpacing',
  'levelMark',
  'levelText',
  'electroSymbol',
  'electroText',
  'tileOriginMark',
  'legendSwatch',
  'legendRowGap',
] as const satisfies readonly (keyof PaperSizes)[];

export type CategoryGraphics = Partial<Readonly<Record<Category, GraphicEffect>>>;

/** Popisky kóty terénu u nároží (RT = rostlý, UT = upravený terén) a které řádky se kreslí. */
export interface TerrainLabels {
  readonly rt: string;
  readonly ut: string;
  readonly show: 'both' | 'rt' | 'ut';
}

/** Styl zobrazení (základ 27). */
export interface Style {
  readonly id: Id;
  readonly name: string;
  readonly layerCombinationId: Id;
  readonly detail: Detail;
  readonly overrideCombinationId: Id;
  /** Grafika podle kategorie v tomto stylu (patro 2). */
  readonly categoryGraphics: CategoryGraphics;
  /** Popisky: co se popisuje (čísla místností, plochy…). */
  readonly labels: Readonly<Record<string, boolean>>;
  /** Údaje razítka místnosti v pořadí (room/stamp.ts); chybí = číslo, název, plocha. */
  readonly roomStamp?: readonly string[];
  /** Spárořez dlažby v půdorysu (prvky stavby 9); chybí = jen při střední a jemné podrobnosti (Projekt). */
  readonly tileJoints?: boolean;
  /**
   * Výšková kóta vždy s plným trojúhelníkem (vzor Arditu); chybí / false = podle ČSN 01 3420: relativní
   * nevyplněná, absolutní (Bpv) plná.
   */
  readonly levelMarkFilled?: boolean;
  /** Půdorysná značka schodiště (stair/symbol.ts); chybí položka = výchozí podle ČSN 01 3420. */
  readonly stairSymbol?: Partial<StairSymbol>;
  /** Kóta terénu v půdorysu: popisky rostlého / upraveného terénu a co se zobrazí; chybí = RT, UT, obojí. */
  readonly terrainLabels?: TerrainLabels;
  /**
   * Hodnoty položek kresby (style/items/): jen odchylky od tovární hodnoty katalogu pro podrobnost stylu;
   * jedna hodnota na položku (rozhodnutí uživatele 2026-12-08). Do verze 12 `parts` (jen vidět / skrýt).
   */
  readonly items?: ItemValues;
  /** Významy čar, které má styl jinak než projekt (např. čáry nad rovinou řezu tenčeji). */
  readonly lineMeanings?: LineMeaningOverrides;
  /**
   * Nastavení kót (zakončení, pera, číslo, odkazové čáry, jednotky – style/dimension-settings.ts); chybí
   * položka = z velikostí na papíře projektu. Migrace 10 → 11 ho stylům doplní celé.
   */
  readonly dimension?: Partial<DimensionSettings>;
  /** Písmo výkresu stylu – jméno rodiny písma (style/drawing-font.ts); chybí = ISOCPEUR. */
  readonly drawingFont?: string;
  readonly defaultScale: number;
  /** Měřítko šraf: násobí všechny rozměry šraf (0,5–3, výchozí 1). Mění velikost, ne tvar. */
  readonly hatchScale: number;
  /** Skupina anotací, do které jde nová kóta. */
  readonly defaultAnnotationLayerId: Id;
  /**
   * Výchozí filtr rekonstrukce (fáze) pohledů stylu – předvolba fáze z `overrideCombinations`; chybí / null =
   * vše. Pohled ho smí přepsat (návrh šablon a pohledů 2.1, od verze 81).
   */
  readonly phaseFilterId?: Id | null;
  /** Pořadí v přepínači sad a v okně Nastavení zobrazení (0 = první); chybí = za ostatními. */
  readonly order?: number;
  /** Styl jen pro výkresy: v přepínači sad nahoře není (pohledy ho používat smí). */
  readonly hidden?: boolean;
  /** Z které tovární předvolby styl vznikl (Studie / Projekt / Elektro); null = vlastní nebo prázdný. */
  readonly presetOf?: StylePresetKey | null;
  readonly source?: LibraryRef;
}

/** Tovární předvolby stylů (základ 27): předlohy pro nový styl. */
export type StylePresetKey = 'study' | 'project' | 'electro';
export const STYLE_PRESET_KEYS = ['study', 'project', 'electro'] as const satisfies readonly StylePresetKey[];

/** Tabulka tlouštěk čar (základ 32): pero × měřítko → mm na papíře. */
export interface PenTable {
  /** Měřítka sloupců (jmenovatel: 50 = 1:50). */
  readonly scales: readonly number[];
  /** Pro každé pero tloušťky v mm, ve stejném pořadí jako `scales`. */
  readonly pens: readonly { readonly pen: number; readonly widths: readonly number[] }[];
}

export interface DisplaySettings {
  readonly schemaVersion: number;
  readonly layers: Readonly<Record<Id, Layer>>;
  readonly layerCombinations: Readonly<Record<Id, LayerCombination>>;
  readonly rules: Readonly<Record<Id, Rule>>;
  readonly overrideCombinations: Readonly<Record<Id, OverrideCombination>>;
  readonly styles: Readonly<Record<Id, Style>>;
  readonly penTable: PenTable;
  /** Patro 1: výchozí grafika (úplná) a grafika podle kategorie. */
  readonly baseGraphics: ResolvedEffect;
  /** Významy čar projektu (style/items/meanings.ts): pero a typ čáry podle toho, co čára znamená. */
  readonly lineMeanings: LineMeanings;
  readonly categoryGraphics: CategoryGraphics;
  readonly paperSizes: PaperSizes;
  /**
   * Grafika vzdálené oblasti řezu (Archicad „Distant Area“): prvky dál než „vzdálená oblast od“ dostanou
   * tento efekt jako úpravu pohledu (patro 4); chybí = beze změny.
   */
  readonly farArea?: GraphicEffect;
  /** Kopie šraf použitých v projektu s odkazem na původ (základy 21, 34); jsou součástí balíčku. */
  readonly hatches: Readonly<Record<string, Hatch>>;
}
