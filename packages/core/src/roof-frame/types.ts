// Generátor krovu (rozhodnutí 11 – Krovy, krok S4b; vzor průvodce krovem Archicadu): objekt v modelu navázaný
// na střechu. Uložené je jen nastavení (které části vytvořit, průřezy, rozteč, výšky); trámy se z rovin
// střechy počítají a nesou `generator` = { generátor, klíč části, zámek } (základ 16). Ručně upravený trám
// se zamkne a generátor ho nepřepíše; smazaný trám si generátor pamatuje (`removed`) a znovu ho nevytvoří.
import type { Id } from '../ids/index.ts';
import type { Status, VariantRef } from '../model/types.ts';

/** Kleštiny (párové po obou bocích krokví) nebo vazný trám (jeden trám v ose krokví). */
/** Stolice plných vazeb: stojatá nebo ležatá. */
export type TrussKind = 'standing' | 'lying';
export const TRUSS_KINDS: readonly TrussKind[] = ['standing', 'lying'];

export type CollarKind = 'pair' | 'tie';
export const COLLAR_KINDS: readonly CollarKind[] = ['pair', 'tie'];

/** Nastavení generátoru – ploché, aby šlo stejně do příkazu, info boxu i okna průvodce (základ 15). */
export interface RoofFrameSettings {
  /** Krokve (i námětky mezi nárožím / úžlabím): vytvořit, typ, největší rozteč (mm). */
  readonly rafters: boolean;
  readonly rafterTypeId: Id;
  readonly spacing: number;
  /** Krajní krokev v přesahu štítu (nese přesah střechy přes štítovou zeď). */
  readonly gableRafters: boolean;
  /** Kleštiny / vazný trám ve výšce `collarHeight` nad podlažím střechy (osa trámu). */
  readonly collars: boolean;
  readonly collarKind: CollarKind;
  readonly collarTypeId: Id;
  readonly collarHeight: number;
  /** Vrcholová vaznice pod hřebenem (středové vaznice a sloupky jsou S4c). */
  readonly ridgePurlin: boolean;
  readonly purlinTypeId: Id;
  /** Pozednice na zdivu po referenční čáře okapových hran; odsazení dovnitř od ref. čáry (mm). */
  readonly wallplates: boolean;
  readonly wallplateTypeId: Id;
  readonly wallplateInset: number;
  /** Přesah konce pozednice za vnitřní líc štítu do zdi (mm; hlášení uživatele 2026-11-29). */
  readonly wallplateOverhang: number;
  /** Nárožní a úžlabní krokve. */
  readonly hips: boolean;
  readonly hipTypeId: Id;
  /** Výměny u otvorů ve střeše – připraveno, otvory ve střeše zatím nejsou (sekce 15). */
  readonly trimmers: boolean;
  /** Stav nových trámů (stávající krov zaměřený a vygenerovaný = existing). */
  readonly status: Status;
  /** Plné vazby – stojatá stolice se 2 vaznicemi (nepovinné, výchozí truss-settings.ts). */
  readonly trusses?: boolean;
  readonly trussSpacing?: number;
  readonly purlinHeight?: number;
  readonly postTypeId?: Id;
  readonly struts?: boolean;
  readonly lowerCollars?: boolean;
  readonly lowerCollarHeight?: number;
  readonly upperCollars?: boolean;
  readonly collarBeam?: boolean;
  /** Pásky u sloupků plných vazeb (pokyn uživatele 2026-11-30): výška napojení od podlahy a úhel. */
  readonly braces?: boolean;
  readonly braceHeight?: number;
  readonly braceAngle?: number;
  /** Druh stolice plných vazeb (S4c): stojatá (svislé sloupky) nebo ležatá (šikmé sloupky, rozpěra). */
  readonly trussKind?: TrussKind;
  /** Sklon šikmých sloupků ležaté stolice od vodorovné (°). */
  readonly lyingAngle?: number;
}

export interface RoofFrame {
  readonly id: Id;
  readonly roofId: Id;
  readonly variant: VariantRef;
  readonly settings: RoofFrameSettings;
  /** Klíče částí, které uživatel smazal (generátor je znovu nevytvoří, „Vrátit vše“ je obnoví). */
  readonly removed: readonly string[];
}

/** Rozsahy hodnot (mm). */
export const MIN_SPACING = 300;
export const MAX_SPACING = 3000;
export const DEFAULT_SPACING = 900;
/** Nejkratší vygenerovaný trám (půdorysná délka, mm) – kratší kousky v rozích se vynechají. */
export const MIN_MEMBER = 150;
