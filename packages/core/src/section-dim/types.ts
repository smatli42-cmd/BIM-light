// Délková kóta v řezu a pohledu (hlášení uživatele 2026-11-27: kóta v okně řezu nešla vložit; Revit / Archicad
// kótují v řezu běžně). Anotace řezu, asociativní k modelu: svislá kóta mezi úrovněmi (podlaží, horní / spodní
// hrana stěny nebo desky – jako výšková kóta), vodorovná mezi boky prvků v řezu (levý / pravý okraj stěny
// nebo desky na výkrese). Po změně modelu se přepočítá. Uložená je jen poloha kótovací čáry.
import type { Id } from '../ids/index.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { LevelRef } from '../level-dim/types.ts';

/**
 * Bok prvku na výkrese řezu: levý (u0) nebo pravý (u1) okraj stěny / desky; `axis` = osa trámu (K3);
 * `draft` = bod `vertex` 2D kresby řezu (elementId = id kresby; připomínka uživatele 2026-12-01).
 */
export interface SideRef {
  readonly kind: 'side';
  readonly elementId: Id;
  /** `edge`, `back` = viditelná hrana a zadní strana kaslíku v detailu podhledu (elementId = řez detailu, P6). */
  readonly side: 'left' | 'right' | 'axis' | 'draft' | 'point' | 'edge' | 'back';
  /** U `point` bez dílce konec šikminy střechy či trámu nebo konec hřebene (line-ends.ts). */
  readonly vertex?: number;
  /**
   * Hrana dílce skříně nebo lamely (`slat:l1:3`): `elementId` = skříň, `side` left / right = hrana, `point` = vrchol
   * nakresleného obrysu `vertex` (roh, začátek nebo konec oblouku).
   */
  readonly boardId?: Id;
}

/**
 * Hranice vrstev skladby nebo líc šikmé střechy (od verze 211): `boundary` u stěny od referenčního líce (1 = za první
 * vrstvou), u desky a střechy shora (0 = horní líc, počet vrstev = spodní líc).
 */
export interface SectionLayerRef {
  readonly kind: 'layer';
  readonly elementId: Id;
  readonly boundary: number;
  /** Výškový pás skladby stěny, která jich má víc. */
  readonly band?: number;
  /**
   * Místo na výkrese (u, z), kde se na šikmé čáře měří; vybere i rovinu střechy. Svislá kóta bere výšku v jeho u,
   * vodorovná polohu v jeho z. U svislé a vodorovné čáry nemusí být.
   */
  readonly spot?: Vec2;
}

export type SectionDimRef = Exclude<LevelRef, { readonly kind: 'layer' }> | SectionLayerRef | SideRef;

/** Směr měření: svisle (výšky), vodorovně (po výkrese), nebo kolmo k šikmé čáře (Revit Aligned; od verze 211). */
export type SectionDimOrientation = 'vertical' | 'horizontal' | 'aligned';

export interface SectionDimension {
  readonly id: Id;
  readonly sectionId: Id;
  readonly orientation: SectionDimOrientation;
  readonly a: SectionDimRef;
  readonly b: SectionDimRef;
  /**
   * Poloha kótovací čáry: u svislé u (mm po výkrese), u vodorovné z (mm nad ±0,000), u kolmé u paty
   * kótovací čáry na referenční rovině střechy (společné celé řadě, drží i po změně sklonu). Kóta podél šikminy mezi
   * jejími konci: kolmá vzdálenost od ní (along.ts).
   */
  readonly offset: number;
  /** Posun čísla po kótovací čáře od středu (mm, + doprava a nahoru); chybí = uprostřed. */
  readonly textShift?: number;
  readonly annotationLayerId: Id;
  readonly locked: boolean;
}

export const isSideRef = (r: SectionDimRef): r is SideRef => r.kind === 'side';
