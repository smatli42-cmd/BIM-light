// Základ (návrh základů kap. 4): pas pod stěnou nebo po vlastní čáře a patka pod sloupkem nebo volná. IFC: IfcFooting
// (STRIP_FOOTING / PAD_FOOTING), vazba na stěnu a sloupek IfcRelConnectsElements (`relations`, druh `foundation`).
// Osa, šířka, rohy a sloučený obrys se neukládají – počítají se z hostitele a napojení (základ 4, strips.ts, pads.ts).
import type { Path, Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { LibraryRef, Status, VariantRef } from '../model/types.ts';
import type { GraphicEffect } from '../style/types.ts';

/** Tvar základu: pas, nebo patka. */
export type FootingShape = 'strip' | 'pad';

/** Šířka části: nosná vrstva stěny + přesahy (nejméně `min`), nebo pevná. */
export type FootingWidth =
  | { readonly from: 'host'; readonly left: number; readonly right: number; readonly min: number }
  | { readonly fixed: number };

/** Tvar části v příčném řezu; `step` = horní polovina užší (`topWidth`), `taper` = nahoře se zužuje na `topWidth`. */
export type FootingProfile = 'rect' | 'step' | 'taper';

/** Část základu po výšce, shora dolů (těleso jednoho základu se svým materiálem). */
export interface FootingPart {
  readonly id: Id;
  readonly name: string;
  readonly materialId: Id;
  readonly profile: FootingProfile;
  /** Šířka horního stupně, u `taper` horní plochy. */
  readonly topWidth?: FootingWidth;
  readonly width: FootingWidth;
  /** Patka: délka (mm, napříč šířce) a délka horního stupně; chybí = stejná jako šířka. */
  readonly length?: number;
  readonly topLength?: number;
  /** Výška zkosení (mm, jen `taper`), shora z výšky části; pod ním je část svislá. */
  readonly taperHeight?: number;
  /** Výška v mm, nebo `rest` = zbytek mezi horním lícem a pevnými částmi (nejvýš jedna část). */
  readonly height: number | 'rest';
  /** Modul výšky zbytku (výška tvárnice); co nevyjde na násobek, dostane část pod ní. */
  readonly module?: number;
  /** Část je bednění: vykazuje se plochou (m²), ne objemem betonu. */
  readonly formwork?: boolean;
}

/** Poloha pasu vůči nosné vrstvě stěny: na střed, nebo líc v líci s vnější / vnitřní stranou. */
export type FootingAxis = 'center' | 'outer' | 'inner';
export const FOOTING_AXES: readonly FootingAxis[] = ['center', 'outer', 'inner'];

/** Betonáž: do bednění (jáma s pracovním prostorem), nebo přímo do výkopu. */
export type FootingPour = 'formwork' | 'pit';

/** Zemnicí pásek v pasu (návrh kap. 4, etapa Z4): na výšku v ose pasu nad základovou spárou. Kreslí se, model ho nenese. */
export interface EarthStrip {
  /** Materiál v popisku a výkazu, např. FeZn. */
  readonly name: string;
  /** Průřez (mm) a krytí betonem od základové spáry. */
  readonly width: number;
  readonly thickness: number;
  readonly cover: number;
}
export const DEFAULT_EARTH_STRIP: EarthStrip = { name: 'FeZn', width: 30, thickness: 4, cover: 50 };

/**
 * Vrstva izolace základu (návrh kap. 6, detail paty): na vnější straně nosné vrstvy od horního líce pasu po spodek
 * stěny, kde na ni navazuje sokl. Pořadí od zdiva ven (hydroizolace, XPS).
 */
export interface FootingCoverLayer {
  readonly id: Id;
  readonly materialId: Id;
  readonly thickness: number;
}

/** Typ základu (kopie s odkazem na knihovnu, základ 21). */
export interface FootingType {
  readonly id: Id;
  readonly mark: string;
  readonly name: string;
  readonly shape: FootingShape;
  readonly parts: readonly FootingPart[];
  readonly axis: FootingAxis;
  /** Přesah volného konce za konec stěny (mm). */
  readonly endExtension: number;
  /** Překrytí betonu v odskoku (mm). */
  readonly stepOverlap: number;
  readonly concreteClass: string;
  readonly pour: FootingPour;
  /** Výchozí horní líc nových pasů typu; chybí = pod deskou. Vlastní úroveň má jen kus. */
  readonly top?: FootingTypeTop;
  /** Zemnicí pásek; chybí = typ ho nemá. Jen pas. */
  readonly earthStrip?: EarthStrip;
  /** Izolace základu pod vnějšími stěnami; chybí = žádná. Jen pas. */
  readonly cover?: readonly FootingCoverLayer[];
  readonly source?: LibraryRef;
}

/** Horní líc: spodek nosné vrstvy desky, spodek stěny, nebo vlastní úroveň (vše + odsazení v mm). */
export type FootingTopAt = 'slab' | 'host' | 'level';
export type FootingTypeTop = Exclude<FootingTopAt, 'level'>;
export interface FootingTop {
  readonly at: FootingTopAt;
  /** Odsazení (mm); u `level` výška od podlahy podlaží. */
  readonly offset: number;
}

/** Kde základ stojí: pod stěnou nebo sloupkem (vztah `foundation`), nebo samostatně po čáře či v bodě. */
export type FootingPlace =
  | { readonly on: 'host' }
  /** Čára středu; `width` = šířka, ze které se počítají části `from: 'host'` (nosná vrstva bývalé stěny). */
  | {
      readonly on: 'line';
      readonly path: Path;
      readonly width: number;
      /** Na které straně čáry je vnější líc: 1 = vlevo (chybí), −1 = vpravo. */
      readonly outward?: 1 | -1;
    }
  /** Samostatná patka: střed a natočení (°, proti směru hodin). */
  | { readonly on: 'point'; readonly at: Vec2; readonly angle: number };

/** Ruční úpravy (základ 16): přežijí každý přepočet, `footing.resetManual` je zruší. */
export interface FootingManual {
  readonly axis?: FootingAxis;
  /**
   * Odsazení osy (mm, kladně k vnější straně stěny; u samostatného pasu doleva od směru čáry). U patky pod
   * sloupkem odsazení X ve směru průřezu sloupku.
   */
  readonly offset?: number;
  /** Patka pod sloupkem: odsazení Y (mm) a natočení (°) vůči průřezu sloupku. */
  readonly offsetY?: number;
  readonly angle?: number;
  /** Vlastní šířka nejširší části (mm), u patky i délka hlavní části. */
  readonly width?: number;
  readonly length?: number;
  readonly top?: FootingTop;
  /** Základová spára od podlahy podlaží (mm). */
  readonly bottom?: number;
  /** Přesah začátku a konce (mm); null = podle typu a napojení. */
  readonly ends?: readonly [number | null, number | null];
  /** Vlastní překrytí betonu v odskocích pasu (mm); chybí = podle typu. */
  readonly stepOverlap?: number;
}
export type FootingLock = keyof FootingManual;

/**
 * Odskok základové spáry pasu (návrh 3.6): `at` = vzdálenost od začátku pasu (vnější konec tělesa) v mm, `drop` = o
 * kolik je spára za ním níž (záporně výš). Horní líc zůstává, beton se překryje pod výš položenou částí.
 */
export interface FootingStep {
  readonly id: Id;
  readonly at: number;
  readonly drop: number;
  /** Posun rámečku s výškou spáry za odskokem proti místu, které si najde sám (mm). */
  readonly noteOffset?: Vec2;
}

/** Sklopený řez pasem v půdorysu základů (návrh 3.10): `at` = místo řezu od začátku pasu (mm). */
export interface FoldedSection {
  readonly id: Id;
  readonly at: number;
}

/** Nejmenší a největší šířka i výška prostupu (mm). */
export const FOOTING_OPENING_SIZE = { min: 20, max: 3000 };

/**
 * Prostup pasem (návrh 3.9, základ 19): poloha po délce hostitele jako otvor ve stěně, IFC IfcOpeningElement
 * s IfcRelVoidsElement. Jde s pasem, proto je jeho součástí.
 */
export interface FootingOpening {
  readonly id: Id;
  readonly shape: 'rect' | 'circle';
  /** Osa prostupu od začátku pasu (mm). */
  readonly at: number;
  /** Šířka po délce pasu a výška (mm); kruh má obě stejné (průměr). */
  readonly width: number;
  readonly height: number;
  /** Dno od podlahy podlaží (mm). */
  readonly bottom: number;
  /** Označení PR1, co prostupem vede a profese. */
  readonly mark: string;
  readonly name?: string;
  readonly discipline?: string;
  /** Posun popisku proti místu, které si najde sám (mm). */
  readonly noteOffset?: Vec2;
}

/** Základ. `top` a `bottom` jsou hodnoty ze založení, účinné hodnoty s ručními úpravami dá resolve.ts. */
export interface Footing {
  readonly id: Id;
  readonly ifcClass: string;
  readonly category: 'footing';
  readonly discipline: string;
  readonly status: Status;
  readonly variant: VariantRef;
  /** Podlaží, jehož stěny základ nese (návrh 3.10). */
  readonly storeyId: Id;
  readonly typeId: Id;
  /** Vlastní označení kusu; chybí = značka typu (Z1). */
  readonly mark?: string;
  readonly place: FootingPlace;
  readonly top: FootingTop;
  /** Základová spára od podlahy podlaží (mm); chybí jen u patky = horní líc − výška typu. */
  readonly bottom?: number;
  readonly manual?: FootingManual;
  /** Odskoky spáry a prostupy – jen pas; pořadí podle vzdálenosti od začátku. */
  readonly steps?: readonly FootingStep[];
  readonly openings?: readonly FootingOpening[];
  /** Posun rámečku s výškou spáry prvního úseku (mm). */
  readonly noteOffset?: Vec2;
  /** Sklopené řezy v půdorysu; jen pas. */
  readonly foldedSections?: readonly FoldedSection[];
  /** Vývody zemnicího pásku ke svodům (mm od začátku pasu); jen typ se zemnicím páskem. */
  readonly earthOutlets?: readonly number[];
  /** Izolace základu: true / false ručně, chybí = podle stěny (jen vnější). */
  readonly covered?: boolean;
  readonly graphicOverride?: GraphicEffect;
}

/** Vztah základ – stěna nebo sloupek (IfcRelConnectsElements). */
export interface FoundationRelation {
  readonly id: Id;
  readonly kind: 'foundation';
  readonly footingId: Id;
  readonly hostId: Id;
}

/** Meze kontroly základů (návrh 3.12) v mm; jen upozorňují, rozměry a únosnost posoudí statik. */
export interface FoundationRules {
  /** Nejmenší hloubka spáry pod upraveným terénem u obvodové stěny. */
  readonly depthOuter: number;
  /** Totéž uvnitř domu. */
  readonly depthInner: number;
  /** Nejmenší přesah pasu přes nosnou vrstvu stěny na každé straně. */
  readonly overhang: number;
  /** Nejmenší beton kolem prostupu: od základové spáry, konce pasu a odskoku. */
  readonly opening: number;
}
export const DEFAULT_FOUNDATION_RULES: FoundationRules = {
  depthOuter: 800,
  depthInner: 500,
  overhang: 100,
  opening: 100,
};

/** Výchozí základová spára od podlahy podlaží a hloubka upraveného terénu, když v projektu terén není (mm). */
export const DEFAULT_FOOTING_BOTTOM = -1300;
