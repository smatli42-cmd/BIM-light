// Značka 2D (návrh docs/navrh-znacky-2d.md, kap. 11; etapa Z1): kus bloku účelu Značka vložený do jednoho místa
// – podlaží (půdorys), řezu / pohledu nebo výkresového listu – a nikde jinde se nekreslí (Revit Detail Item,
// AutoCAD INSERT, Archicad 2D objekt). Anotace: nevykazuje se, není v IFC (kap. 0.1 bod 1).
import type { BlockUnits } from '../block/types.ts';
import type { DraftOwner } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';

/** Vlastník značky = místo, kde je vidět (kap. 4); detail 2D a interiérový pohled přibudou s ED6b a Z5. */
export type SymbolOwner = Extract<DraftOwner, { kind: 'storey' | 'section' | 'sheet' }>;

export interface SymbolInstance {
  readonly id: Id;
  /** Definice = blok účelu `symbol`. */
  readonly blockId: Id;
  readonly owner: SymbolOwner;
  /** Bod vložení v souřadnicích vlastníka (půdorys x, y; řez u, z; list mm papíru). */
  readonly at: Vec2;
  /** Natočení ve stupních proti směru hodin. */
  readonly angleDeg: number;
  /** Zrcadleno vodorovně = podle svislé osy bloku (místní x se obrátí; před natočením). */
  readonly mirrorH: boolean;
  /** Zrcadleno svisle = podle vodorovné osy bloku (místní y se obrátí; před natočením); jde s vodorovným. */
  readonly mirrorV: boolean;
  /** Poměr kusu (výchozí 1); druh značky (modelová / výkresová) je vlastnost definice. */
  readonly scale: number;
  /** Skupina anotací (základ 28). */
  readonly annotationLayerId: Id;
  /** Maskovací plocha pod značkou (zakryje model pod sebou, ne anotace). */
  readonly mask?: boolean;
  readonly locked?: boolean;
  /**
   * Pořadí proti nábytku v půdorysu (plan-cover): auto = podle výšky `planHeight`, bottom = vždy vespod; chybí =
   * vždy navrchu, nábytek ji nezakrývá a ona nezakrývá jeho.
   */
  readonly planOrder?: 'auto' | 'bottom';
  /** Výška značky nad podlahou podlaží pro pořadí podle výšky (mm); chybí = SYMBOL_PLAN_HEIGHT. */
  readonly planHeight?: number;
}

/** Výchozí výška značky v pořadí podle výšky: sedák židle (mm nad podlahou). */
export const SYMBOL_PLAN_HEIGHT = 450;

/** Kategorie značek (kap. 7): dělí menu 2D značek uvnitř oddílu Modelové / Výkresové. */
export interface SymbolCategory {
  readonly id: Id;
  readonly name: string;
  /** Oddíl: model = modelové (skutečná velikost), paper = výkresové (pevná velikost na papíře). */
  readonly kind: BlockUnits;
  readonly order: number;
}

const cat = (id: string, name: string, kind: BlockUnits, order: number): SymbolCategory => ({
  id,
  name,
  kind,
  order,
});

/** Výchozí seznam kategorií (kap. 7); id jsou pevná, aby šla vestavěná sada (Z2) zařadit. */
export const DEFAULT_SYMBOL_CATEGORIES: readonly SymbolCategory[] = [
  cat('sc-accessories', 'Doplňky', 'model', 1),
  cat('sc-staffage', 'Štafáž', 'model', 2),
  cat('sc-vegetation', 'Vegetace', 'model', 3),
  cat('sc-vehicles', 'Vozidla', 'model', 4),
  cat('sc-sanitary-2d', 'Zařizovací 2D', 'model', 5),
  cat('sc-details', 'Detaily', 'model', 6),
  cat('sc-model-custom', 'Vlastní', 'model', 7),
  cat('sc-orientation', 'Orientace', 'paper', 1),
  cat('sc-levels', 'Výškové', 'paper', 2),
  cat('sc-drawing', 'Výkres', 'paper', 3),
  cat('sc-paper-custom', 'Vlastní', 'paper', 4),
];

/** Výchozí kategorie nové značky podle druhu (Vlastní). */
export const customCategory = (kind: BlockUnits): Id =>
  kind === 'model' ? 'sc-model-custom' : 'sc-paper-custom';

export const defaultSymbolCategories = (): Record<Id, SymbolCategory> =>
  Object.fromEntries(DEFAULT_SYMBOL_CATEGORIES.map((c) => [c.id, c]));

/** Barva maskovací plochy = barva papíru (tovární hodnota, ne volba generátoru; návrh Značky 2D). */
export const MASK_COLOR = '#ffffff';
/** Role maskovací výplně: zakryje vše nakreslené před ní, i čáry (značka 2D, kolečko popisky nábytku). */
export const SYMBOL_MASK_ROLE = 'maska značky';
