// 2D kresba (základ 22: jedno společné jádro, čáry nejsou BIM prvky). Vzor Archicad (Čára, Oblouk / Kružnice,
// Křivka, Šrafa) a Revit (Detail Lines, Filled Region). Položka kresby patří podlaží (půdorys) nebo řezu
// (Revit: detailní čáry jsou vázané na pohled) a má skupinu anotací se zámkem (základ 28). Tloušťka jen číslem
// pera (základ 32), konečný vzhled určí funkce grafiky (základ 11). Souřadnice v mm: v půdorysu x, y modelu,
// v řezu u (po výkrese) a z (výška nad ±0,000).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { LabelSpot } from '../label/types.ts';
import type { LineType } from '../style/types.ts';

/**
 * Komu kresba patří: podlaží (půdorys), řez / pohled (kreslí se jen v něm), výkres (text a kresba na listu,
 * mm papíru od levého dolního rohu; výkresy V3) nebo razítko (kresba vlastního razítka, mm od jeho levého
 * dolního rohu; výkresy V3).
 */
export type DraftOwner =
  | { readonly kind: 'storey'; readonly storeyId: Id }
  | { readonly kind: 'section'; readonly sectionId: Id }
  | { readonly kind: 'sheet'; readonly sheetId: Id }
  | { readonly kind: 'titleBlock'; readonly titleBlockId: Id }
  /** Blok Editoru 2D (ED2; AutoCAD BLOCK, Revit rodina): mm bloku od jeho počátku, osa y nahoru. */
  | { readonly kind: 'block'; readonly blockId: Id };

/** Id vlastníka kresby (podlaží, řez, výkres nebo razítko). */
export function draftOwnerId(o: DraftOwner): Id {
  if (o.kind === 'storey') return o.storeyId;
  if (o.kind === 'section') return o.sectionId;
  if (o.kind === 'sheet') return o.sheetId;
  if (o.kind === 'block') return o.blockId;
  return o.titleBlockId;
}

/** Kresba bez pohledu (výkres, razítko, blok): měřítko 1, kreslí se tloušťkou a barvou položky. */
export const isPaperOwner = (o: DraftOwner): boolean =>
  o.kind === 'sheet' || o.kind === 'titleBlock' || o.kind === 'block';

/**
 * Lomená čára s obloukovými úseky (AutoCAD / IFC IfcIndexedPolyCurve): úsek i jde z bodu i do bodu i + 1
 * (u uzavřené i z posledního do prvního); `bulges[i]` = tan(středový úhel / 4), 0 = rovný úsek.
 */
export interface DraftPath {
  readonly points: readonly Vec2[];
  readonly bulges: readonly number[];
  readonly closed: boolean;
}

/** Tvar položky kresby. Obdélník = uzavřená lomená čára (Rozhodl Code 2). */
export type DraftShape =
  | { readonly kind: 'line'; readonly a: Vec2; readonly b: Vec2 }
  | { readonly kind: 'polyline'; readonly path: DraftPath }
  /** Oblouk proti směru hodin od `start` do `end` (úhly v radiánech). */
  | {
      readonly kind: 'arc';
      readonly center: Vec2;
      readonly radius: number;
      readonly start: number;
      readonly end: number;
    }
  | { readonly kind: 'circle'; readonly center: Vec2; readonly radius: number }
  /** Šrafa (Archicad Šrafa, Revit Filled Region): obrys a ostrůvky (otvory) jako uzavřené lomené čáry. */
  | {
      readonly kind: 'hatch';
      readonly boundary: DraftPath;
      readonly holes: readonly DraftPath[];
      /** Šrafa z knihovny (základ 34); null = jen výplň. */
      readonly hatchId: string | null;
      /** Pero čar šrafy. */
      readonly hatchPen: number;
      /** Barva výplně pod šrafou; null = bez výplně. */
      readonly fillColor: string | null;
      /** Kreslit obrys (perem a typem čáry položky); false = jen šrafa. */
      readonly outline: boolean;
    }
  /**
   * Text (STAV-interier 2; Archicad Text, Revit Text Note): vložný bod uprostřed výšky na straně podle
   * zarovnání (výchozí vlevo), výška písma v mm na papíře (základ 29, stejná ve všech měřítcích), barva
   * z položky (`color`) nebo z grafiky.
   */
  | ({
      readonly kind: 'text';
      readonly at: Vec2;
      readonly text: string;
      readonly height: number;
      /** Zarovnání k vložnému bodu; chybí = vlevo. */
      readonly align?: TextAlign;
      /** Šířka pole v mm na papíře (razítko, výkresy V3): delší text se zmenší; chybí = bez omezení. */
      readonly fit?: number;
    } & TextLook)
  /**
   * Popiska (STAV-interier 3; Archicad Label, Revit Text Note s odkazovou čarou): zakončení na hrotu (tečka,
   * šipka nebo nic), odkazová čára perem a barvou položky k zalomení, vodorovná polička k textu na straně
   * od hrotu; text nad poličkou ve vlastní barvě (`textColor`) nebo barvě čáry.
   */
  | ({
      readonly kind: 'label';
      readonly tip: Vec2;
      /** Hroty dalších odkazových čar ze stejného zalomení (jen popiska bez vazby na kus); chybí = jedna čára. */
      readonly tips?: readonly Vec2[];
      readonly elbow: Vec2;
      readonly text: string;
      readonly height: number;
      /** Barva textu; chybí / null = barva čáry. */
      readonly textColor?: string | null;
      /** Zakončení na hrotu; chybí = tečka (ČSN: ukazovací čára končí na ploše tečkou). */
      readonly marker?: LabelMarker;
      /** Vazba na kus nábytku (I1c): text se skládá živě z jeho údajů; chybí = text je pevný. */
      readonly link?: LabelLink;
      /**
       * Odkazová čára popisky nábytku (jen s `link`): chybí = podle typu popisky, true = sama, když je celá popiska
       * mimo kus, false = nikdy. `elbow` je střed popisky a `tip` střed kusu (furniture/label-follow.ts); písmo,
       * výšku, pero a barvu má typ popisky, tady se nečtou.
       */
      readonly leader?: boolean;
    } & TextLook)
  /**
   * Kóta 2D kresby (ED4; AutoCAD DIMALIGNED / DIMRADIUS / DIMDIAMETER / DIMANGULAR / DIMARC): body podle druhu
   * (drafting/dim2d.ts) – poslední je vždy poloha kótovací čáry / textu. S `refs` je kóta navázaná na kresbu
   * (měří živě kótovaný úsek nebo bod); bez nich nebo po smazání kótovaného měří své uložené body.
   */
  | {
      readonly kind: 'dim';
      readonly dim: DraftDimKind;
      readonly points: readonly Vec2[];
      readonly refs?: readonly DraftDimRef[];
      /** Přepsaný text; chybí / null = skutečná hodnota. */
      readonly text?: string | null;
    };

/** Druh kóty 2D: lineární (vodorovná / svislá podle polohy), zarovnaná, poloměr, průměr, úhel, délka oblouku. */
export type DraftDimKind = 'linear' | 'aligned' | 'radius' | 'diameter' | 'angle' | 'arcLength';
export const DRAFT_DIM_KINDS: readonly DraftDimKind[] = [
  'linear',
  'aligned',
  'radius',
  'diameter',
  'angle',
  'arcLength',
];
export const DRAFT_DIM_NAMES: Readonly<Record<DraftDimKind, string>> = {
  linear: 'Lineární kóta',
  aligned: 'Zarovnaná kóta',
  radius: 'Poloměr',
  diameter: 'Průměr',
  angle: 'Úhel',
  arcLength: 'Délka oblouku',
};

/** Vazba kóty 2D: úsek položky (oblouk, čára), bod položky (úchyt), nebo bod vložení bloku. */
export type DraftDimRef =
  | { readonly draftId: Id; readonly edge: number }
  | { readonly draftId: Id; readonly vertex: number }
  | { readonly base: true };

/** Popiska navázaná na kus: id skříně / předmětu / základu a vlastní typ popisky (chybí = výchozí typ projektu). */
export interface LabelLink {
  readonly elementId: Id;
  /** Místo popisky u prvku (label/types.ts); chybí = nábytek. */
  readonly spot?: LabelSpot;
  /** Základ: kde na pasu odkazová čára začíná (0 = začátek osy, 1 = konec); chybí = střed. */
  readonly along?: number;
  /** Typ z `display.labelTypes` (label/): obsah, tvar a velikost popisky. */
  readonly typeId?: Id;
}

/** Písmo textu a popisky (připomínka uživatele 2026-12-12); chybí = výchozí ze stylu. */
export interface TextLook {
  /** Rodina písma; chybí / null = písmo textů stylu. */
  readonly font?: string | null;
  readonly bold?: boolean;
  readonly italic?: boolean;
}

export type TextAlign = 'left' | 'center' | 'right';
export const TEXT_ALIGNS: readonly TextAlign[] = ['left', 'center', 'right'];
export type LabelMarker = 'dot' | 'arrow' | 'none';
export const LABEL_MARKERS: readonly LabelMarker[] = ['dot', 'arrow', 'none'];

export type DraftKind = DraftShape['kind'];
export const DRAFT_KINDS: readonly DraftKind[] = [
  'line',
  'polyline',
  'arc',
  'circle',
  'hatch',
  'text',
  'label',
  'dim',
];

export const DRAFT_KIND_NAMES: Readonly<Record<DraftKind, string>> = {
  line: 'Čára',
  polyline: 'Řetězová čára',
  arc: 'Oblouk',
  circle: 'Kružnice',
  hatch: 'Šrafa',
  text: 'Text',
  label: 'Popiska',
  dim: 'Kóta',
};

/** Položka 2D kresby (IFC IfcAnnotation). */
export interface DraftItem {
  readonly id: Id;
  readonly owner: DraftOwner;
  readonly shape: DraftShape;
  /**
   * Číslo pera čáry (základ 32) = pozice tloušťky v řadě ISO 128 (uživatel vybírá tloušťku v mm, návrh
   * Editor 2D -2, 4.5); null = Dle hladiny (ED2b: tloušťka skupiny anotací, jinak z kategorie Kresba 2D).
   */
  readonly pen: number | null;
  /** Typ čáry; null = Dle hladiny (ED2b). */
  readonly lineType: LineType | null;
  /** Vlastní barva čáry; null = Dle hladiny (barva skupiny anotací, jinak z grafiky Kresby 2D). */
  readonly color: string | null;
  readonly annotationLayerId: Id;
  readonly locked: boolean;
  /** Role čáry v bloku (volitelná pomůcka, návrh Editor 2D -2, 4.5); chybí = kreslí se, jak je nakreslena. */
  readonly role?: DraftRole;
}

/**
 * Role čáry (Revit podkategorie, AutoCAD ByBlock): obrys, vnitřní, zakrytá, výplň, pomocná (netiskne se),
 * text, podle vložení (tloušťka a barva z místa vložení symbolu).
 */
export type DraftRole = 'outline' | 'inner' | 'hidden' | 'fill' | 'aux' | 'text' | 'byBlock';
export const DRAFT_ROLES: readonly DraftRole[] = [
  'outline',
  'inner',
  'hidden',
  'fill',
  'aux',
  'text',
  'byBlock',
];
export const DRAFT_ROLE_NAMES: Readonly<Record<DraftRole, string>> = {
  outline: 'Obrys',
  inner: 'Vnitřní',
  hidden: 'Zakrytá',
  fill: 'Výplň',
  aux: 'Pomocná (netiskne se)',
  text: 'Text',
  byBlock: 'Podle vložení',
};

/** Výchozí vlastnosti nové kresby (Archicad: pero 1, plná čára). */
export const DRAFT_DEFAULTS = { pen: 1, lineType: 'solid' as LineType, hatchPen: 1 } as const;
