// Kostra okna Editor typů (docs/maketa-editor-typu.md, varianta A a část 6): seznam typů, hlava typu s počtem
// kusů, velký náhled a sekce polí. Druh typu dodá jen data podle těchto popisů; najetí na pole, přepínání
// pohledu, přepis kóty a opačný směr (díl → pole) dělá kostra.
import type { ComponentChildren } from 'preact';
import type { FieldHint } from '../../field-picture/active-field.ts';
import type { Unit } from '../../field-picture/number-step.ts';
import type { IconName } from '../../icons/paths.ts';

/** Řádek seznamu typů. */
export interface TypeRow {
  readonly id: string;
  /** Značka typu; druhy bez značky (povrchy, materiály) ji nemají. */
  readonly mark?: string;
  readonly name: string;
  /** Hlavní míra („1 500 × 1 500“). */
  readonly size: string;
  /** Počet kusů v projektu. */
  readonly count: number;
  /** Miniatura (SVG) kreslená stejně jako náhled. */
  readonly thumb: string;
}

export interface TypeGroup {
  readonly id: string;
  readonly title: string;
  /** Krátký název ve filtru; bez názvů se filtr neukáže. */
  readonly chip: string;
  /** Text vpravo v nadpisu místo počtu kusů. */
  readonly sum?: string;
  /** Skupina se rozbaluje na místě (kategorie povrchů); otevřená je ta s vybraným typem. */
  readonly folds?: boolean;
  readonly rows: readonly TypeRow[];
}

/** Velikost obrázku v px makety (1 rem = 12 px makety). */
export interface StageSize {
  readonly w: number;
  readonly h: number;
}

export interface TypeView {
  readonly id: string;
  readonly label: string;
  readonly draw: (size: StageSize, outside: boolean, turn?: Turn) => string;
  /** Vlastní obsah plochy náhledu místo obrázku z `draw` (popiska, která jde odtáhnout). */
  readonly body?: () => ComponentChildren;
  /** Na čem obrázek závisí kromě typu (vybrané pole členění): změna ho překreslí. */
  readonly state?: string;
  /** Obrázek jde myší otáčet a kolečkem přiblížit (3D). */
  readonly turns?: boolean;
}

/** Pootočení 3D obrázku proti výchozímu pohledu (°). */
export interface Turn {
  readonly az: number;
  readonly el: number;
}

/** Úprava přímo v náhledu, dokud je otevřená její sekce (Členění a otevírání oken). */
export interface StageTools {
  readonly section: string;
  readonly view: string;
  /** Nástroje vpravo nad obrázkem (místo přepínače Zevnitř / Zvenku, ten je pak u popisku obrázku). */
  readonly bar: () => ComponentChildren;
  /** Vrstva nad obrázkem ve stejné velikosti. */
  readonly layer: (size: StageSize, outside: boolean) => ComponentChildren;
  readonly hint: FieldHint;
  /** Upřesnění popisku pohledu, který přepínač stran překryje („kolmo na střechu“). */
  readonly from?: string | undefined;
}

export interface TypeSection {
  readonly id: string;
  readonly icon: IconName;
  readonly title: string;
  /** Souhrn hodnot zavřené sekce. */
  readonly sum: string;
  /** Pohled, na který se náhled přepne při otevření sekce. */
  readonly view: string;
  /** Klíče měr a dílů, které do sekce patří (klik na díl v náhledu ji otevře). */
  readonly keys: string;
  /** Věta pod náhledem, když je sekce otevřená a žádné pole není aktivní (jinak obecná). */
  readonly cap?: ComponentChildren;
  readonly body: () => ComponentChildren;
}

/** Číselné pole, které jde přepsat i kliknutím na kótu v náhledu. */
export interface DimField {
  /** Jméno pole v panelu (testid) – pod ním se drží rozepsaná hodnota. */
  readonly id: string;
  readonly label: string;
  readonly unit: Unit;
  readonly value: number;
  readonly onSet: (v: number) => void;
}

/** Kóta právě přepisovaná v náhledu. */
export interface DimEditing {
  /** Klíče kóty (data-d). */
  readonly d: string;
  readonly field: DimField;
  /** Střed vstupu v náhledu (px obrazovky od rohu obrázku). */
  readonly x: number;
  readonly y: number;
  /** Vysvětlivka pod vstupem; nevejde-li se, nad ním. */
  readonly above: boolean;
}
