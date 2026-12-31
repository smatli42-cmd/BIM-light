// Okna a dveře (etapa 4, rozhodnutí 2, katalog `docs/katalog-okna-dvere.md`): typ = sada parametrů
// (O1, D1…), instance = výplň otvoru (`opening.fill`). Otvor zůstává jediným prvkem, který stěnu vyřízne
// (základ 19); IFC: IfcWindow / IfcDoor + IfcRelFillsElement.
import type { Id } from '../ids/index.ts';
import type { LabelSpot } from '../label/types.ts';
import type { LibraryRef } from '../model/types.ts';
import type { GridNode } from '../panel-grid/types.ts';
import type { OpeningSide } from '../opening/types.ts';
import type { WindowHardware } from './hardware.ts';
import type { ShadingOptions, WindowShading } from './shading/types.ts';

export type WindowKind = 'window' | 'door';

/** Tvar okna (horní hrana, Ardit „Horní hrana“): rovný, půlkruh, segment, šikmý, kruh. */
export type WindowShape =
  | { readonly kind: 'rect' }
  | { readonly kind: 'arch' }
  | { readonly kind: 'segment'; readonly rise: number }
  | { readonly kind: 'slope'; readonly rise: number; readonly high: 'left' | 'right' }
  | { readonly kind: 'round' };
export type WindowShapeKind = WindowShape['kind'];
export const SHAPE_KINDS: readonly WindowShapeKind[] = ['rect', 'arch', 'segment', 'slope', 'round'];

/** Ostění u jednoho líce: rovné, zalomené (ozub do stěny – otvor u líce širší), šikmé (otvor se rozšíří). */
export interface Reveal {
  readonly kind: 'straight' | 'rebate' | 'splay';
  /** Zalomené: šířka ozubu (o kolik je otvor u líce širší, do stěny); šikmé: rozšíření u líce (mm, na stranu). */
  readonly width: number;
  /** Zalomené: hloubka ozubu od líce (mm); 0 = až k rámu (Rozhodl Code 37). */
  readonly depth: number;
  readonly left: boolean;
  readonly right: boolean;
  readonly top: boolean;
}
export const REVEAL_KINDS = ['straight', 'rebate', 'splay'] as const;

/**
 * Napojení vrstev stěny na okno (O1): podle stěny (příznaky vrstev a zakončení typu stěny), nebo nezalamovat –
 * vrstvy skončí na hraně otvoru, i zateplení.
 */
export type RevealWrap = 'wall' | 'none';
export const REVEAL_WRAPS: readonly RevealWrap[] = ['wall', 'none'];

/** Napojení zvlášť vně a uvnitř; chybí = podle stěny (u kusu podle typu). */
export interface RevealWraps {
  readonly exterior?: RevealWrap;
  readonly interior?: RevealWrap;
}

/** Vztažné místo osazení v tloušťce stěny (Archicad Reveal depth, Ardit „od vnějšího líce“). */
export type PlacementRef = 'center' | 'exterior' | 'core' | 'interior';
export const PLACEMENT_REFS: readonly PlacementRef[] = ['center', 'exterior', 'core', 'interior'];

export interface WindowPlacement {
  readonly ref: PlacementRef;
  /** Odsazení vnějšího líce rámu od vztažného místa směrem dovnitř (mm); u středu posun středu rámu. */
  readonly offset: number;
}

export interface WindowFrame {
  /** Šířka profilu rámu v pohledu (mm). */
  readonly width: number;
  /** Hloubka rámu (tloušťka ve stěně, mm). */
  readonly depth: number;
  /** Barva rámu (hex) – 3D a pohled. */
  readonly color: string;
  /** Materiál rámu (výpis, IFC); null = podle druhu (plast). */
  readonly materialName: string;
  /** Šířka profilu křídla v pohledu (mm). */
  readonly sash: number;
}

export interface WindowSills {
  /**
   * Vnitřní parapetní deska: zapnuto, přesah přes vnitřní líc (mm), tloušťka (mm); `side` = přesah do stran
   * za ostění na každou stranu (mm, chybí = SILL_EXT, připomínka uživatele 2026-12-10).
   */
  readonly inner: {
    readonly on: boolean;
    readonly overhang: number;
    readonly thickness: number;
    readonly side?: number;
  };
  /** Vnější parapet (plech): zapnuto, přesah přes vnější líc (mm), přesah do stran za ostění (mm). */
  readonly outer: { readonly on: boolean; readonly overhang: number; readonly side?: number };
}

export interface DoorParts {
  /** Tloušťka dveřního křídla (mm). */
  readonly leaf: number;
  /** Výška prahu (mm), 0 = bez prahu. */
  readonly threshold: number;
}

/** Překlad nad otvorem (window/lintel.ts): výška, uložení na každou stranu, materiál (null = Železobeton). */
export interface WindowLintel {
  readonly on: boolean;
  readonly height: number;
  readonly bearing: number;
  readonly materialId: Id | null;
}

/** Vlastnosti Pset_WindowCommon / Pset_DoorCommon a výpisu (texty, prázdné = neuvedeno). */
export interface WindowProps {
  readonly reference: string;
  readonly product: string;
  readonly lintel: string;
  readonly glazing: string;
  readonly thermal: string;
  readonly fire: string;
  readonly security: string;
  readonly acoustic: string;
  readonly note: string;
}

export interface WindowType {
  readonly id: Id;
  readonly kind: WindowKind;
  readonly ifcClass: 'IfcWindowType' | 'IfcDoorType';
  readonly name: string;
  /** Značka typu (O1, D1…) – výpis, popis v půdorysu. */
  readonly mark: string;
  /** Šablona, ze které typ vznikl (základ 21). */
  readonly library?: LibraryRef;
  /** Stavební otvor (mm). */
  readonly width: number;
  readonly height: number;
  /** Připojovací spára po obvodu (mm); u dveří dole není. */
  readonly joint: number;
  /** Výchozí parapet nové instance (spodní hrana nad spodkem stěny, mm). */
  readonly sill: number;
  readonly shape: WindowShape;
  readonly frame: WindowFrame;
  /** Mřížka polí s otevíráním při pohledu ze strany otvírání (základ 18). */
  readonly grid: GridNode;
  readonly placement: WindowPlacement;
  readonly reveals: { readonly exterior: Reveal; readonly interior: Reveal };
  readonly sills: WindowSills;
  readonly door: DoorParts;
  /** Zábradlí francouzského okna: výška nad spodkem otvoru (mm), 0 = bez zábradlí. */
  readonly railing: number;
  /** Kování (klika, zámek, závěsy…) – doplněk uživatele 2026-11-29. */
  readonly hardware: WindowHardware;
  readonly props: WindowProps;
  /** Přetažení vnějšího zateplení přes rám (mm, pokyn uživatele 2026-11-30); chybí = 30. */
  readonly insulationOverlap?: number;
  /** Přetažení zateplení přes rám nahoře (mm, pokyn uživatele 2026-12-25); chybí = stejné jako na stranách. */
  readonly insulationOverlapTop?: number;
  /** Nejmenší tloušťka izolace v ostění před rámem (mm, O1); chybí nebo 0 = stejná jako přetažení. */
  readonly insulationReveal?: number;
  /** Tloušťka izolace v ostění nahoře (mm); chybí = stejná jako na stranách. */
  readonly insulationRevealTop?: number;
  /** Napojení vrstev stěny vně a uvnitř (O1); chybí = podle stěny. */
  readonly revealWrap?: RevealWraps;
  /**
   * Bezrámové okno (vzor uživatele 2026-12-10): stěna vně i uvnitř přesahuje celý rám – ostění je zalomené
   * o šířku rámu až k rámu (window/cut.ts revealsOf); chybí = ne.
   */
  readonly frameless?: boolean;
  /** Překlad nad otvorem (řez); chybí = bez překladu (typy z doby před 2026-12-07). */
  readonly lintel?: WindowLintel;
  /** Venkovní stínění (žaluzie, roleta, screen); chybí = bez stínění. */
  readonly shading?: WindowShading;
  /**
   * Střešní okno (návrh střešních oken 3.1): okno osazené kolmo do roviny střechy; chybí = okno ve stěně.
   * Rozměr typu zůstává stavební otvor (jako u ostatních oken), rám = otvor − 2 × spára.
   */
  readonly roof?: RoofWindowSpec;
}

/** Tvar roviny ostění střešního okna: vodorovně, svisle, kolmo k rovině střechy. */
export type RoofRevealPlane = 'horizontal' | 'vertical' | 'normal';
export const ROOF_REVEAL_PLANES: readonly RoofRevealPlane[] = ['horizontal', 'vertical', 'normal'];

/** Údaje střešního okna v typu (návrh střešních oken 3.1, Rozhodl Code 3, 8). */
export interface RoofWindowSpec {
  /** Ostění pod rámem: nahoře, dole (boky kolmo k rovině střechy). */
  readonly reveal: { readonly top: RoofRevealPlane; readonly bottom: RoofRevealPlane };
  /** Lemování podle krytiny (výpis, 3D): profilovaná, plochá, bez. */
  readonly flashing: 'profiled' | 'flat' | 'none';
  /** Viditelná šíře lemování nad krytinou kolem rámu (mm); chybí = 50 (zbytek je pod krytinou). */
  readonly flashingWidth?: number;
  /** Povolený sklon střechy (°) – kontrola. */
  readonly slopeMin: number;
  readonly slopeMax: number;
  /** Ovládání: madlo nahoře / klika dole (výchozí výška spodní hrany 1000 / 1200). */
  readonly control: 'top' | 'bottom';
  /** Rozměrový kód (volný text, např. „78/118“ nebo kód výrobce). */
  readonly code: string;
  /** Výlez na střechu: bez kontroly výšky spodní a horní hrany (není okno na výhled). */
  readonly exit?: boolean;
  /** Montáž: standardní (rám nad krytinou), zapuštěná (o 40 mm níž); chybí = standardní. */
  readonly mount?: 'standard' | 'recessed';
  /**
   * Spodní líc rámu pod horním lícem latí při standardní montáži (mm, ryska na rámu; Rozhodl Code 49);
   * chybí = 49 (frame.ts ROOF_SEAT).
   */
  readonly seat?: number;
  /** Vnitřní obložení ostění (Rozhodl Code 49); chybí = sádrokarton 12,5 mm. */
  readonly lining?: RoofWindowLining;
}

/** Vnitřní obložení střešního okna: materiál z knihovny (null = Sádrokarton) a tloušťka desky (mm). */
export interface RoofWindowLining {
  readonly materialId: Id | null;
  readonly thickness: number;
}

/** Výplň otvoru = instance okna / dveří. */
export interface OpeningFill {
  readonly typeId: Id;
  /** Líc stěny, na který se okno / dveře otvírají (u okna vnitřní); druhý líc je vnější. */
  readonly openSide: OpeningSide;
  /** Zrcadlit (levé ↔ pravé, Revit Flip Hand). */
  readonly mirror: boolean;
  /** Tvar parapetů v obloukové stěně (rovný / podle stěny); chybí = podle stěny. */
  readonly sillShape?: { readonly inner?: 'straight' | 'wall'; readonly outer?: 'straight' | 'wall' };
  /** Přetažení zateplení přes rám jen u této instance (mm); chybí = podle typu. */
  readonly insulationOverlap?: number;
  /** Přetažení nahoře jen u této instance (mm); chybí = podle typu. */
  readonly insulationOverlapTop?: number;
  /** Tloušťka izolace v ostění jen u této instance (mm); chybí = podle typu. */
  readonly insulationReveal?: number;
  /** Tloušťka izolace v ostění nahoře jen u této instance (mm); chybí = podle typu. */
  readonly insulationRevealTop?: number;
  /** Napojení vrstev stěny jen u této instance (strana, která chybí = podle typu). */
  readonly revealWrap?: RevealWraps;
  /** Označení v popisce (O01, D01…); chybí = automaticky podle pořadí (window/tag-number.ts). */
  readonly tag?: string;
  /** Poloha popisky (kroužku) v půdorysu, posun od středu otvoru na líci (mm); chybí = výchozí. */
  readonly tagOffset?: { readonly x: number; readonly y: number };
  /** Vlastní typ popisky podle místa (label/); chybí = výchozí typ projektu. */
  readonly labelTypes?: Readonly<Partial<Record<LabelSpot, Id>>>;
  /** Odkazová čára kolečka jen u tohoto kusu: true = automaticky, false = nikdy; chybí = podle typu. */
  readonly tagLeader?: boolean;
  /** Stínění jen u tohoto kusu (co chybí, platí z typu); null = kus stínění nemá, chybí = podle typu. */
  readonly shading?: ShadingOptions | null;
}

export const STRAIGHT: Reveal = {
  kind: 'straight',
  width: 0,
  depth: 0,
  left: true,
  right: true,
  top: true,
};

export const EMPTY_PROPS: WindowProps = {
  reference: '',
  product: '',
  lintel: '',
  glazing: '',
  thermal: '',
  fire: '',
  security: '',
  acoustic: '',
  note: '',
};
