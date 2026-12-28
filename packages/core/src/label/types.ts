// Typ popisky prvku (docs/navrh-editor-popisek.md, kap. 3 a 7; schváleno 2026-12-22): co v popisce stojí (řádky
// z polí výkazu a pevného textu), jaký má tvar, velikost v mm na papíře a odkazovou čáru. Data projektu
// (`display.labelTypes`); popiska sama nese jen prvek, polohu, případně vlastní typ a volbu čáry.
import type { Id } from '../ids/index.ts';

/** Druh prvku, kterému typ patří; po vytvoření se nemění. */
export type LabelTarget = 'furniture' | 'window' | 'door' | 'wall' | 'footing' | 'fixture';
export const LABEL_TARGETS: readonly LabelTarget[] = [
  'furniture',
  'window',
  'door',
  'wall',
  'footing',
  'fixture',
];

/**
 * Místo popisky u prvku (návrh 3.1): nábytek volně na kusu i vedle něj, okno a dveře před lícem v ose
 * (`*.tag`), dveře navíc v ose otvoru přes stěnu (`door.label`), stěna u líce (`wall`, značka typu), zařizovací předmět
 * štítkem před sebou (`fixture`), základ v půdorysu
 * základů popisem (`footing`), rámečkem výšek (`footing.level`) a popisem zemnicího pásku (`footing.earth`). Každé
 * místo má svůj výchozí typ. Klíče míst oken a dveří jsou zároveň položky kresby, které popisku ve stylu
 * zapínají.
 */
export type FootingSpot = 'footing' | 'footing.level' | 'footing.earth';
export type LabelSpot =
  'furniture' | 'window.tag' | 'door.label' | 'door.tag' | 'wall' | 'fixture' | FootingSpot;
/** Místa popisek oken a dveří. */
export type OpeningSpot = Exclude<LabelSpot, 'furniture' | 'wall' | 'fixture' | FootingSpot>;
/** Místa popisek druhu prvku; první je hlavní (platí, když ho nikdo neřekne). */
export const LABEL_SPOTS: Readonly<Record<LabelTarget, readonly [LabelSpot, ...LabelSpot[]]>> = {
  furniture: ['furniture'],
  window: ['window.tag'],
  door: ['door.label', 'door.tag'],
  wall: ['wall'],
  footing: ['footing', 'footing.level', 'footing.earth'],
  fixture: ['fixture'],
};
const SPOT_TARGET = new Map(LABEL_TARGETS.flatMap((t) => LABEL_SPOTS[t].map((s) => [s, t] as const)));
export const spotTarget = (s: LabelSpot): LabelTarget => SPOT_TARGET.get(s) as LabelTarget;

export type LengthUnit = 'mm' | 'cm' | 'm';
export const LENGTH_UNITS: readonly LengthUnit[] = ['mm', 'cm', 'm'];
export type LetterCase = 'upper' | 'lower';

/** Část řádku: pevný text, nebo pole výkazu s předponou a příponou (zmizí s prázdným polem). */
export type LabelPart = { readonly text: string } | LabelFieldPart;
export interface LabelFieldPart {
  readonly field: string;
  readonly prefix?: string;
  readonly suffix?: string;
  /** Jednotka délky; chybí = podle projektu (jako ve výkazu). */
  readonly unit?: LengthUnit;
  readonly decimals?: number;
  /** Tisíce oddělené mezerou („1 970“); chybí = podle druhu prvku (okna, dveře a stěny ano, nábytek ne). */
  readonly thousands?: boolean;
  readonly case?: LetterCase;
}

export type FieldOp = 'is' | 'isNot' | 'greater' | 'less' | 'contains' | 'empty' | 'notEmpty';
export const FIELD_OPS: readonly FieldOp[] = [
  'is',
  'isNot',
  'greater',
  'less',
  'contains',
  'empty',
  'notEmpty',
];
/** Podmínka „pole – porovnání – hodnota“ (řádek popisky; později hromadné popsání a filtr výkazu). */
export interface FieldCondition {
  readonly field: string;
  readonly op: FieldOp;
  readonly value?: string | number;
}

/** Kde řádek stojí: v tvaru (chybí), pod ním, nebo vedle něj na straně od prvku. */
export type RowPlace = 'below' | 'beside';
export interface LabelRow {
  readonly parts: readonly LabelPart[];
  readonly place?: RowPlace;
  /** Výška písma řádku v mm na papíře; chybí = podle popisky. */
  readonly height?: number;
  readonly bold?: boolean;
  readonly when?: FieldCondition;
}

export type LabelShapeKind = 'circle' | 'ellipse' | 'rect' | 'shelf' | 'none';
export const LABEL_SHAPES: readonly LabelShapeKind[] = ['circle', 'ellipse', 'rect', 'shelf', 'none'];
/** Tvary s obrysem: řádek může stát v tvaru, nebo pod ním. */
export const isClosedShape = (k: LabelShapeKind): boolean => k !== 'shelf' && k !== 'none';

export type LeaderEnd = 'dot' | 'arrow' | 'none';
export const LEADER_ENDS: readonly LeaderEnd[] = ['dot', 'arrow', 'none'];

export interface LabelType {
  readonly id: Id;
  readonly name: string;
  readonly target: LabelTarget;
  readonly rows: readonly LabelRow[];
  /** Dělicí čára za kolikátým řádkem; null = žádná (u poličky za prvním). */
  readonly lineAfter: number | null;
  /** Prázdný údaj: vynechat i s řádkem, který by zůstal prázdný, nebo pomlčka. */
  readonly empty: 'skip' | 'dash';
  readonly shape: {
    readonly kind: LabelShapeKind;
    /** Výplň: bez, barva papíru (zakryje kresbu pod sebou), nebo vlastní barva. */
    readonly fill: null | 'paper' | string;
    /** Text, který se do kolečka nevejde: protáhnout do oválu, nebo zmenšit písmo. */
    readonly long: 'oval' | 'shrink';
  };
  readonly size: {
    /** Průměr kolečka, výška elipsy a rámečku (mm na papíře). */
    readonly mm: number;
    /** Velikost : výška písma – písmo roste s popiskou, dokud nemá vlastní výšku. */
    readonly ratio: number;
  };
  readonly text: {
    /** Rodina písma; null = podle stylu pohledu. */
    readonly font: string | null;
    /** Výška písma v mm na papíře; null = podle velikosti. */
    readonly height: number | null;
    readonly bold: boolean;
    readonly italic: boolean;
    /** Barva textu; null = podle stylu. */
    readonly color: string | null;
  };
  /** Číslo pera obrysu a odkazové čáry (základ 32); null = z funkce grafiky (základ 11). */
  readonly pen: number | null;
  readonly leader: {
    readonly show: 'auto' | 'off';
    readonly path: 'straight' | 'elbow';
    readonly end: LeaderEnd;
  };
}

/** Rozsahy hodnot (stejné pro příkaz i okno editoru). */
export const LABEL_LIMITS = {
  size: { min: 4, max: 20, step: 0.5 },
  text: { min: 1, max: 20, step: 0.5 },
  decimals: { min: 0, max: 3 },
  rows: 6,
} as const;

/** Výška písma popisky v mm na papíře. */
export const labelTextHeight = (t: LabelType): number => t.text.height ?? t.size.mm / t.size.ratio;
