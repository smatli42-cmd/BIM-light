// Základ (návrh základů kap. 4): pas pod stěnou, později patka. IFC: IfcFooting (STRIP_FOOTING / PAD_FOOTING),
// vazba na stěnu IfcRelConnectsElements (`relations`, druh `foundation`). Osa, šířka, rohy a sloučený obrys se
// neukládají – počítají se ze stěny a jejích napojení (základ 4, strips.ts).
import type { Path } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { LibraryRef, Status, VariantRef } from '../model/types.ts';
import type { GraphicEffect } from '../style/types.ts';

/** Tvar základu: pas (v Z1 jediný), patka přijde se Z2. */
export type FootingShape = 'strip' | 'pad';

/** Šířka části: nosná vrstva stěny + přesahy (nejméně `min`), nebo pevná. */
export type FootingWidth =
  | { readonly from: 'host'; readonly left: number; readonly right: number; readonly min: number }
  | { readonly fixed: number };

/** Tvar části v příčném řezu; `step` = horní polovina užší (`topWidth`). `taper` přijde se Z2. */
export type FootingProfile = 'rect' | 'step' | 'taper';

/** Část základu po výšce, shora dolů (těleso jednoho základu se svým materiálem). */
export interface FootingPart {
  readonly id: Id;
  readonly name: string;
  readonly materialId: Id;
  readonly profile: FootingProfile;
  /** Šířka horního stupně (jen `step`). */
  readonly topWidth?: FootingWidth;
  readonly width: FootingWidth;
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
  /** Překrytí betonu v odskoku (mm, Z3). */
  readonly stepOverlap: number;
  readonly concreteClass: string;
  readonly pour: FootingPour;
  /** Výchozí horní líc nových pasů typu; chybí = pod deskou. Vlastní úroveň má jen kus. */
  readonly top?: FootingTypeTop;
  /** Popis do výkazu; chybí = název typu. */
  readonly description?: string;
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

/** Kde základ stojí: pod stěnou (vztah `foundation`), nebo samostatně po vlastní čáře. */
export type FootingPlace =
  | { readonly on: 'host' }
  /** Čára středu; `width` = šířka, ze které se počítají části `from: 'host'` (nosná vrstva bývalé stěny). */
  | {
      readonly on: 'line';
      readonly path: Path;
      readonly width: number;
      /** Na které straně čáry je vnější líc: 1 = vlevo (chybí), −1 = vpravo. */
      readonly outward?: 1 | -1;
    };

/** Ruční úpravy (základ 16): přežijí každý přepočet, `footing.resetManual` je zruší. */
export interface FootingManual {
  readonly axis?: FootingAxis;
  /** Odsazení osy (mm, kladně k vnější straně stěny; u samostatného pasu doleva od směru čáry). */
  readonly offset?: number;
  /** Vlastní šířka nejširší části (mm). */
  readonly width?: number;
  readonly top?: FootingTop;
  /** Základová spára od podlahy podlaží (mm). */
  readonly bottom?: number;
  /** Přesah začátku a konce (mm); null = podle typu a napojení. */
  readonly ends?: readonly [number | null, number | null];
}
export type FootingLock = keyof FootingManual;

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
  readonly bottom: number;
  readonly manual?: FootingManual;
  readonly graphicOverride?: GraphicEffect;
}

/** Vztah základ – stěna (IfcRelConnectsElements). */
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
}
export const DEFAULT_FOUNDATION_RULES: FoundationRules = { depthOuter: 800, depthInner: 500, overhang: 100 };

/** Výchozí základová spára od podlahy podlaží a hloubka upraveného terénu, když v projektu terén není (mm). */
export const DEFAULT_FOOTING_BOTTOM = -1300;
