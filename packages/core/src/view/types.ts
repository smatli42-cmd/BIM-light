// Pohled (základ 26): podlaží + výřez + měřítko + styl (+ označené místní úpravy).
import type { PieceRef } from '../piece-drawing/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { HiddenLine } from '../line-hide/types.ts';
import type { CategoryGraphics, Detail, GraphicEffect, LayerState } from '../style/types.ts';
import type { ItemValues } from '../style/items/types.ts';
import type { SitePlan } from '../site-plan/types.ts';
import type { TempVisibility } from './temporary.ts';

/** Místní úpravy pohledu oproti stylu; prázdné = „styl beze změn“. */
export interface ViewLocalOverrides {
  readonly layerStates?: Readonly<Record<Id, LayerState>>;
  readonly detail?: Detail;
  readonly overrideCombinationId?: Id;
  /** Úprava grafiky podle kategorie (patro 4). */
  readonly categoryGraphics?: CategoryGraphics;
  /** Místní úprava položek kresby (style/items/: vidět / skrýt, pero, typ čáry…); do verze 78 `parts`. */
  readonly items?: ItemValues;
  /**
   * Pravidla grafiky jen pro tento pohled (patro 3, mají přednost před kombinací přepisů stylu; návrh šablon
   * a pohledů 3.1). Seřazený seznam id z `display.rules`, první má přednost.
   */
  readonly ruleIds?: readonly Id[];
}

/** Co z pohledu potřebuje funkce grafiky (půdorys i 3D pohled): styl, místní úpravy, fáze, přepisy. */
export type GraphicView = Pick<
  View,
  | 'name'
  | 'styleId'
  | 'local'
  | 'elementOverrides'
  | 'phaseFilterId'
  | 'temporary'
  | 'hiddenElements'
  | 'layerCombinationId'
  | 'localByStyle'
> & {
  /** Pohled výkresu kusu nábytku: ukazuje jen kus (piece-drawing/scope.ts). */
  readonly piece?: PieceRef;
};

export interface View {
  readonly id: Id;
  readonly name: string;
  readonly storeyId: Id;
  /**
   * Druh půdorysu: chybí = běžný půdorys podlaží; `foundation` = půdorys základů pod podlažím (návrh základů
   * 3.10): pohled shora jen na základy, bez stěn, šraf a nábytku; `site` = situace (navrh-situace 6.7): sever
   * nahoře, souřadnice v mm od počátku projektu (site-plan/frame.ts), stavba otočená podle natočení projektu; `ceiling` = pohled na strop
   * podlaží (návrh podhledů, kap. 5): podhledy, stěny a otvory, orientace jako půdorys.
   */
  readonly kind?: 'foundation' | 'site' | 'ceiling';
  /** Podklady a posunutá čísla parcel situace; chybí = výchozí. */
  readonly sitePlan?: SitePlan;
  /** Výřez v mm modelu; null = celé podlaží. */
  readonly crop: { readonly min: Vec2; readonly max: Vec2 } | null;
  /** Měřítko (jmenovatel: 50 = 1:50). Mění jen tloušťky čar (základ 29). */
  readonly scale: number;
  readonly styleId: Id;
  readonly local: ViewLocalOverrides;
  /**
   * Místní úpravy odložené u jiných stylů (styl → úpravy, view/by-style.ts): vrátí se, až se pohled přepne zpět.
   * Chybí = žádné.
   */
  readonly localByStyle?: Readonly<Record<Id, ViewLocalOverrides>>;
  /** Aktivní skupina anotací; null = výchozí podle stylu. */
  readonly activeAnnotationLayerId: Id | null;
  /** Rovina řezu půdorysu nad úrovní podlaží (mm, výchozí 1000; plán stěn Z4, Z6). */
  readonly cutPlane: number;
  /** Přepis prvku „jen v tomto pohledu“ (patro 6). */
  readonly elementOverrides: Readonly<Record<Id, GraphicEffect>>;
  /**
   * Uložený pohled (jde na výkresy, má pevné nastavení), nebo pracovní okno podlaží (false; jedno na
   * podlaží, nastavení se mění volně – koncepce rozhraní, část 4).
   */
  readonly saved: boolean;
  /**
   * Filtr rekonstrukce (fáze): předvolba fáze = kombinace pravidel s příznakem `phase`; null = podle stylu
   * (výchozí fáze stylu, bez ní Vše), `PHASE_ALL` = Vše i proti stylu (návrh šablon a pohledů 2.1, verze 81).
   * Platí vedle grafických přepisů a má před nimi přednost (vzor Arditu / Archicadu, 2026-11-26).
   */
  readonly phaseFilterId: Id | null;
  /**
   * Kombinace vrstev pohledu (H1b, pokyn uživatele 2026-12-13 – jako Archicad: kombinace nezávislé na stylech);
   * chybí nebo null = výchozí kombinace stylu. Místní úpravy vrstev platí nad ní.
   */
  readonly layerCombinationId?: Id | null;
  /**
   * Dočasné skrytí / izolace prvků v okně (Revit HH / HI / HR); chybí nebo null = vše. Jen zobrazení,
   * nepovinné (starší projekty bez migrace).
   */
  readonly temporary?: TempVisibility | null;
  /**
   * Trvale skryté prvky v pohledu (Revit Skrýt v pohledu – prvky; view.hideElements / unhideElements).
   * Pohled si je pamatuje; nepovinné (starší projekty bez migrace). Jen zobrazení.
   */
  readonly hiddenElements?: readonly Id[];
  /** Čáry prvků skryté jen v tomto výkresu (view.hideLine, line-hide/); chybí = žádné. */
  readonly hiddenLines?: readonly HiddenLine[];
  /**
   * Zámek „přesně podle stylu“ (návrh šablon a pohledů 3.4): místní úpravy vzhledu jsou zakázané. Skrytí
   * prvků ho neblokuje. Chybí = odemčeno (výchozí).
   */
  readonly locked?: boolean;
  /**
   * Výkres podhledů založený z tohoto pohledu na strop (P6, ceiling-sheet/): list, které kóty a detaily už program
   * založil. Co z nich uživatel smaže, se znovu nezaloží. Chybí = výkres není.
   */
  readonly ceilingSheet?: CeilingSheetState;
}

export interface CeilingSheetState {
  readonly sheetId: Id;
  /** Hlavní řez výkresu: kreslí se v něm i záclona a svit LED. */
  readonly sectionId?: Id;
  /** Klíče založených kót (ceiling-sheet/plan-dims.ts). */
  readonly dims: readonly string[];
  /** Typy hran, které detail dostaly. */
  readonly details: readonly Id[];
}
