// Výšková kóta v řezu a pohledu (ČSN 01 3420; Revit „Spot Elevation“, Archicad „Level Dimension“): anotace
// řezu, asociativní k modelu – odkazuje na úroveň podlaží nebo horní / spodní hranu prvku, ne na souřadnici,
// takže se po změně výšky přepočítá. Má skupinu anotací a zámek (základ 28). Uložená je jen poloha praporku.
import type { Id } from '../ids/index.ts';

/** Na co kóta ukazuje: úroveň podlaží, nebo horní / spodní hrana prvku (stěna, deska). */
export type LevelRef =
  | { readonly kind: 'storey'; readonly storeyId: Id }
  /** `axis` jen u trámu (K3): výška osy (střed osy). */
  | { readonly kind: 'edge'; readonly elementId: Id; readonly edge: 'top' | 'bottom' | 'axis' }
  /** Kóta terénu zadaná číslem (mm k ±0,000); kreslí se plně (ČSN 01 3420). */
  | { readonly kind: 'terrain'; readonly z: number }
  /** Čára rostlého terénu v místě praporku („RT=-0,150“): jde za terénem i za posunem praporku. */
  | { readonly kind: 'ground' }
  /**
   * Parapet (spodní hrana) nebo nadpraží (horní hrana) otvoru – okna, dveří (ČSN 01 3420). Praporek je
   * vázaný na otvor: uložené `at` je posun od osy otvoru na výkrese, posun otvoru posune i kótu.
   */
  | { readonly kind: 'opening'; readonly openingId: Id; readonly edge: 'sill' | 'head' }
  /**
   * Hranice vrstev skladby desky nebo střechy (detail, vzor uživatele 2026-11-30): `boundary` = pořadí
   * hranice shora (0 = horní líc, počet vrstev = spodní líc). U střechy se výška bere v místě kóty na výkrese.
   */
  | { readonly kind: 'layer'; readonly elementId: Id; readonly boundary: number }
  /** Bod 2D kresby řezu (úchyt vertex podle draft.list): výška = jeho z (připomínka uživatele 2026-12-01). */
  | { readonly kind: 'draft'; readonly draftId: Id; readonly vertex: number }
  /**
   * Kóta terénu z půdorysu (kroužek RT / UT u nároží, `planLevelDimId`): výška `which` = rostlý / upravený
   * terén; praporek stojí u rohu stěny (`at` = posun od něj na výkrese), level-dim/terrain-section.ts.
   */
  | { readonly kind: 'terrainMark'; readonly planLevelDimId: Id; readonly which: 'rt' | 'ut' }
  /**
   * Podesta schodiště (K5): `zone` = zóna podesty ve stopě; čistá = horní líc (nášlap), `rough` = hrubá
   * (horní líc nosné konstrukce pod pochozí vrstvou, stair/levels.ts). Jde se schodištěm.
   */
  | { readonly kind: 'stair'; readonly stairId: Id; readonly zone: number; readonly rough?: boolean }
  /** Podhled (P6): `level` = `floor` podlaha, `structure` strop, jinak spodní líc úrovně (`base` = základní). */
  | { readonly kind: 'ceiling'; readonly ceilingId: Id; readonly level: string }
  /** Detail kaslíku podhledu (řez s `ceilingDetail`): spodní líc, horní hrana lemu, vyšší strana. */
  | { readonly kind: 'ceilingDetail'; readonly sectionId: Id; readonly at: 'low' | 'lip' | 'high' }
  /** Horní / spodní hrana dílce skříně (STAV-interier 1): jde se skříní, smazaný dílec kótu smaže. */
  | {
      readonly kind: 'board';
      readonly cabinetId: Id;
      readonly boardId: Id;
      /** `point` = vrchol nakresleného obrysu `vertex` (roh, začátek nebo konec oblouku). */
      readonly edge: 'top' | 'bottom' | 'axis' | 'point';
      readonly vertex?: number;
    };

/**
 * Tvar značky výškové kóty v řezu: praporek (ČSN 01 3420, výchozí), nebo otevřená šipka se svislou odkazovou
 * čarou a vodorovným ramenem s hodnotou (detaily a skladby; Revit typ Spot Elevation, Archicad tvar značky).
 */
export type LevelMarker = 'flag' | 'arrow';
export const LEVEL_MARKERS: readonly LevelMarker[] = ['flag', 'arrow'];
export type LevelArmSide = 'left' | 'right';

/** Výchozí výška lomu odkazové čáry nad hrotem šipky (mm na papíře, vzor uživatele). */
export const ARROW_RISE = 4;

export interface LevelDimension {
  readonly id: Id;
  /** Řez nebo pohled, ve kterém kóta je. */
  readonly sectionId: Id;
  readonly ref: LevelRef;
  /** Poloha praporku po výkrese řezu (u v mm od levého okraje); u otvoru posun od jeho osy (level-dim/opening.ts). */
  readonly at: number;
  /** Praporek pod kótovanou hranou (kóta spodní hrany, ČSN 01 3420); jinak nad ní. */
  readonly below: boolean;
  /** Absolutní kóta (nadmořská výška Bpv, plný trojúhelník); jinak relativní k ±0,000. */
  readonly absolute: boolean;
  readonly annotationLayerId: Id;
  /** Zamčená kóta se nedá posunout ani změnit (smazat jde). */
  readonly locked: boolean;
  /** Tvar značky; chybí = praporek (starší data beze změny, bez migrace). */
  readonly marker?: LevelMarker;
  /** Šipka: lom odkazové čáry nad (u `below` pod) hrotem, mm na papíře; chybí = ARROW_RISE. */
  readonly rise?: number;
  /** Šipka: na kterou stranu jde vodorovné rameno s hodnotou; chybí = vpravo. */
  readonly side?: LevelArmSide;
}
