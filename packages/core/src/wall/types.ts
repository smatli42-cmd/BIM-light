// Stěna a typ stěny (základy 10, 12, 23). IFC: IfcWall, IfcMaterialLayerSet(Usage).
import type { Path, Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { ElementBase } from '../model/types.ts';
export type { HeightBand, LayerFunction, LayerWrap, WallLayer, WallType } from '../wall-type/types.ts';
import type { HeightBinding } from '../model/height.ts';
import type { TopProfile } from '../wall-height/top-profile.ts';
import type { WallPropertyOverrides } from '../wall-props/types.ts';
import type { WallCoping } from '../parapet/types.ts';

/**
 * Referenční čára: líc na straně první vrstvy (výchozí, „uvnitř“), osa („uprostřed“), protilehlý líc
 * na straně poslední vrstvy („vně“, rozhraní UI2), líc jádra.
 */
export type ReferenceLine = 'face' | 'axis' | 'opp-face' | 'core-face';

/** Všechny referenční čáry (popis parametrů příkazů). */
export const REFERENCE_LINES: readonly ReferenceLine[] = ['face', 'axis', 'opp-face', 'core-face'];

/** Strana tloušťky vůči směru kreslení (výchozí doleva, část 1 katalogu kreslení). */
export type WallSide = 'left' | 'right';

/** Instance stěny. `path` je referenční čára (úsečka nebo oblouk). */
export interface Wall extends ElementBase {
  readonly category: 'wall';
  readonly path: Path;
  readonly referenceLine: ReferenceLine;
  readonly side: WallSide;
  readonly height: HeightBinding;
  /** Horní profil (plán stěn Z3): zatím vždy rovný. */
  readonly topProfile: TopProfile;
  /** Přepisy vlastností typu (plán stěn Z7); chybějící klíč = podle typu. */
  readonly properties?: WallPropertyOverrides;
  /** Vršek připojený ke spodnímu líci střechy (střechy S3, Revit „Attach Top“ ke střeše); chybí = rovný. */
  readonly roofAttach?: WallRoofAttach;
  /**
   * Spodek připojený k hornímu líci střechy (vikýř: čelo a bočnice stojí na hlavní střeše; Revit „Attach
   * Base“ ke střeše): pod střechou spodek sleduje horní líc skladby + odsazení; chybí = rovný spodek.
   */
  readonly roofBase?: WallRoofAttach;
  /**
   * Lichoběžníková stěna (Archicad Geometrie stěny „lichoběžníková“, STAV-steny-tvar): tloušťka proměnné
   * vrstvy typu na začátku a na konci (mm); ostatní vrstvy mají stálou tloušťku. Jen přímá stěna.
   */
  readonly taper?: WallTaper;
  /**
   * Stěna z obrysu (Archicad „mnohoúhelníková“, STAV-steny-tvar): uzavřený obrys v místních souřadnicích
   * referenční čáry (wall/outline.ts); jen typ s jednou vrstvou, bez napojení v rozích.
   */
  readonly outline?: WallOutline;
  /** Oplechování koruny (atika ploché střechy, STAV-plocha-strecha P2); chybí = bez oplechování. */
  readonly coping?: WallCoping;
  /** Detail pod pozednicí (navrh-podkrovi-detaily 1); chybí = nosná vrstva rovně, izolace pod bednění, výplň. */
  readonly plateDetail?: WallPlateDetail;
  /** Věnec v nosné vrstvě na vršku zdi (navrh-podkrovi-detaily 5); chybí = zeď bez věnce. */
  readonly ringBeam?: WallRingBeam;
  /** Předstěna: líc stěny, u které stojí (navrh-zarizovaci-predmety, Z4); chybí = samostatná stěna. */
  readonly front?: WallFrontHost;
}

/** Odchylky zdi od výchozího detailu pod pozednicí; uložené je jen to, co se liší. */
export interface WallPlateDetail {
  /** Nosná vrstva jde vedle pozednice ke sklonu a s ní všechny vrstvy pod krokve, bez výplně (podoba do 1. 1. 2027). */
  readonly core?: 'slope';
  /** Vrstvy vně nosné končí pod krokvemi. */
  readonly outer?: 'rafters';
  /** Bez výplně kolem pozednice. */
  readonly fill?: false;
}

/** Věnec na zdi: šířku dává nosná vrstva a polohu vršek zdi nebo pozednice (ring-beam/level.ts). */
export interface WallRingBeam {
  /** Výška věnce (mm). */
  readonly height: number;
  /** Chybí = železobeton projektu. */
  readonly materialId?: Id;
}

/** Líc stěny za předstěnou. Předstěna k němu přiléhá zády a jde s ním (wall-front/follow.ts). */
export interface WallFrontHost {
  readonly wallId: Id;
  readonly face: 'ref' | 'opp';
  /** Postavil ji podhled v podkroví a zase ji smaže; ručně postavené předstěny si nevšímá. */
  readonly attic?: true;
}

/** Obrys stěny: body (x = po referenční čáře od začátku, y = ke straně tloušťky) a bulge úseků (uzavřený). */
export interface WallOutline {
  readonly points: readonly Vec2[];
  readonly bulges: readonly number[];
}

/** Tloušťka proměnné vrstvy na začátku a na konci referenční čáry (mm, kladné). */
export interface WallTaper {
  readonly start: number;
  readonly end: number;
}

/**
 * Vazba vršku stěny na střechu (uložený vztah, základy 16, 24): pod střechou vršek sleduje spodní líc
 * skladby + odsazení (štít, nadezdívka), mimo půdorys střechy zůstane vršek podle výšky stěny.
 */
export interface WallRoofAttach {
  readonly roofId: Id;
  /** Odsazení od spodního líce střechy (mm, záporné = pod střechou). */
  readonly offset: number;
}

/** Líc stěny pro kóty a přichytávání: referenční strana, protilehlá strana, osa. */
export type WallFace = 'ref' | 'opp' | 'axis';
