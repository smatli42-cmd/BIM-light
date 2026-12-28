// Předmět – volný nábytek (návrh docs/navrh-volny-nabytek.md, etapa P1): jeden kus v půdorysu (bod, natočení,
// zrcadlení, podlaží). Rozměry a parametry jsou u kusu (rozhodnutí uživatele 2026-12-12 „Ano, u kusu“, jako
// Archicad); typ předmětu dává výchozí parametry nových kusů a materiály podle role. Tvar bere ze šablony
// (parametry → 3D tělesa + 2D značky); funkce typu (`function`, J4: tabulka
// item/functions.ts) určuje IFC třídu, výkaz a značku elektro; `source` drží šablonu doplňků (I2) a zařizovacích
// předmětů (I3) se symbolem.
import type { ApplianceSpec } from '../appliance/types.ts';
import type { ItemFunction } from './functions.ts';
import type { ItemMount, ItemPose } from './mount-types.ts';
import type { SeatedFace, Seating } from './seating/types.ts';
import type { PlanOrder } from '../plan-cover/types.ts';
import type { GraphicEffect } from '../style/types.ts';
import type { Id } from '../ids/index.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { TriMesh } from '../mesh/types.ts';
import type { Cord } from '../mesh/seams.ts';
import type { CushionInfo } from '../item-template/cushion-types.ts';
import type { Status, VariantRef } from '../model/types.ts';

/** IFC třída kusu (šablona může mít vlastní: radiátor IfcSpaceHeater, tiskárna IfcCommunicationsAppliance). */
export const ITEM_IFC_CLASSES = [
  'IfcFurniture',
  'IfcElectricAppliance',
  'IfcSpaceHeater',
  'IfcCommunicationsAppliance',
  'IfcDiscreteAccessory',
  'IfcOutlet',
  'IfcSanitaryTerminal',
  'IfcValve',
] as const;
export type ItemIfcClass = (typeof ITEM_IFC_CLASSES)[number];

/** Šablony etap P1 a P2 (návrh volného nábytku 4.3). */
export const ITEM_TEMPLATES = [
  'chair',
  'armchair',
  'sofa',
  'cornerSofa',
  'table',
  'coffeeTable',
  'desk',
  'bed',
  'nightstand',
  'dresser',
  'tvStand',
  'sink',
  'oven',
  'microwave',
  'compactOven',
  'dishwasher',
  'fridge',
  'coffeeMachine',
  'warmingDrawer',
  'hob',
  'hood',
  'radiator',
  'printer',
  'grommet',
  'powerBlock',
  'deskDrawer',
  'cableTray',
  'handleBar',
  'handleKnob',
  'handleEdge',
  'washbasin',
  'washbasinTop',
  'wc',
  'wcWall',
  'bathtub',
  'cushionPanel',
  'shower',
  'showerTray',
  'showerScreen',
  'tapWall',
  'tapConcealed',
  'tapDeck',
  'washbasinDouble',
  'washbasinInset',
  'bidetWall',
  'bidet',
  'bathtubFree',
  'bathtubCorner',
  'kitchenSink',
  'slopSink',
  'washer',
  'dryer',
  'towelRadiator',
] as const;
export type ItemTemplateId = (typeof ITEM_TEMPLATES)[number];

/** Hodnota parametru šablony: číslo (mm, kusy), volba (text) nebo ano / ne. */
export type ItemParamValue = number | string | boolean;
export type ItemParams = Readonly<Record<string, ItemParamValue>>;

/** Zdroj tvaru: vestavěná šablona (P1), nebo vlastní šablona projektu (PS2, `model.itemTemplates`). */
export type ItemSource = { readonly template: ItemTemplateId } | { readonly custom: Id };

/** Typ předmětu – položka projektu: šablona, výchozí parametry nových kusů, materiály podle role. */
export interface ItemType {
  readonly id: Id;
  readonly name: string;
  /** Označení do výkazu a popisky (Ž1, S1…). */
  readonly mark: string;
  /** Funkce (navrh-jednotny-predmet 3.3, J4): IFC třída, výkaz a kresba z tabulky `item/functions.ts`. */
  readonly function: ItemFunction;
  /** Upřesnění IFC třídy funkce (radiátor IfcSpaceHeater); chybí = výchozí třída funkce. */
  readonly ifcClass?: ItemIfcClass;
  /** El. přístroj: typ z elektro knihovny projektu – značka ČSN ve stylu Elektro a řádek legendy (J4). */
  readonly electroTypeId?: Id;
  readonly source: ItemSource;
  readonly params: ItemParams;
  /** Role materiálu šablony → materiál projektu (null = bez materiálu). */
  readonly materials: Readonly<Record<string, Id | null>>;
  /** Údaje vestavného spotřebiče (druh `appliance`): zkratka, nika, čelo, výrobce, kód, přípojky. */
  readonly appliance?: ApplianceSpec;
  /** Výrobek do výpisu (item/product.ts); chybí = nevyplněný. */
  readonly product?: ItemProduct;
  /** Osazení do desky nábytku (item/seating); chybí = výchozí osazení šablony. */
  readonly seating?: Seating;
  /** Vlastní půdorysná značka podle podrobnosti (STAV-predmety P2 2, Rozhodl Code 8); chybí = generovaná. */
  readonly planSymbols?: Partial<Readonly<Record<SymbolDetail, CustomSymbol>>>;
  /** Pořadí v půdorysu všech kusů typu, které nemají vlastní; chybí = podle výšky (plan-cover). */
  readonly planOrder?: PlanOrder;
}

/** Výrobce, kód a popis typu do výpisu; u spotřebiče jen popis, výrobce a kód nese `appliance`. */
export interface ItemProduct {
  readonly maker?: string;
  readonly code?: string;
  readonly description?: string;
}

/** Upravená značka typu: tvary v soustavě předmětu a velikost, ve které byla nakreslená (natahuje se). */
export interface CustomSymbol {
  readonly width: number;
  readonly depth: number;
  readonly shapes: readonly SymbolShape[];
}

/** Předmět – jeden kus. */
export interface Item {
  readonly id: Id;
  readonly category: 'furniture';
  readonly discipline: string;
  readonly status: Status;
  readonly variant: VariantRef;
  readonly typeId: Id;
  /**
   * Uložení kusu (navrh-jednotny-predmet 3.2, J1): na ploše hostitele, nebo v přihrádce skříně; poloha
   * a výška se pak počítají z hostitele (point, rotation, elevation jsou odvozená kopie). Chybí = volně.
   */
  readonly mount?: ItemMount;
  /** Poloha volného kusu, který zůstal ležet nebo otočený po uvolnění z plochy; chybí = stojí podle šablony. */
  readonly laid?: ItemPose;
  readonly storeyId: Id;
  /** Označení kusu (N01, I1c); chybí = automaticky podle pořadí přidání (furniture/marks.ts). */
  readonly mark?: string;
  /** Označení zapsal člověk: číslování ho nemění. Chybí = číslo přidělil program. */
  readonly manualMark?: true;
  /** Vkládací bod = střed zadní hrany (předmět stojí zády ke stěně, čelo do místnosti). */
  readonly point: Vec2;
  /** Natočení čela od osy −y projektu (pohled shora, čelo dolů), ve stupních proti směru hodin. */
  readonly rotation: number;
  /** Zrcadlení podle osy předmětu (lehátko vlevo ↔ vpravo). */
  readonly mirrored: boolean;
  /** Spodek nad podlahou podlaží (mm). */
  readonly elevation: number;
  /** Parametry kusu (úplná sada šablony – rozhodnutí uživatele 2026-12-12). */
  readonly params: ItemParams;
  readonly graphicOverride?: GraphicEffect;
  /** Pořadí v půdorysu proti ostatnímu nábytku; auto = podle výšky, i když typ říká jinak; chybí = podle typu. */
  readonly planOrder?: PlanOrder | 'auto';
  /**
   * Kus po změně vlastní šablony neprošel kontrolou (navrh-p2b-sablony 4.4): drží stará tělesa a nese chybu;
   * zmizí při další úspěšné změně. Chybí = v pořádku.
   */
  readonly stale?: { readonly message: string; readonly shape: ItemShape };
}

/** Role čáry značky (pero a typ čáry z funkce grafiky – položky kresby item.*). */
export type SymbolLineRole = 'outline' | 'inner' | 'hidden';

/** Čára značky v mm skutečné velikosti v soustavě značky. */
export interface SymbolLine {
  readonly kind?: 'line';
  readonly points: readonly Vec2[];
  readonly closed: boolean;
  readonly role: SymbolLineRole;
}

/** Oblouk značky (úhly ve stupních proti směru hodin v soustavě značky). */
export interface SymbolArc {
  readonly kind: 'arc';
  readonly center: Vec2;
  readonly r: number;
  readonly from: number;
  readonly to: number;
  readonly role: SymbolLineRole;
}

/** Výplň značky (barva z položky kresby item.fill). */
export interface SymbolFill {
  readonly kind: 'fill';
  readonly points: readonly Vec2[];
  /** Otvory ve výplni (body v mm); chybí = plná výplň. */
  readonly holes?: readonly (readonly Vec2[])[];
}

/** Tvar značky: čára / lomená čára, oblouk, výplň. */
export type SymbolShape = SymbolLine | SymbolArc | SymbolFill;

/** Kvádr tělesa v soustavě předmětu (x po šířce od levého kraje, y od zad dopředu, z od spodku). */
export interface ItemBox {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly dx: number;
  readonly dy: number;
  readonly dz: number;
  /** Role materiálu šablony. */
  readonly role: string;
  /** Jméno dílu vlastní šablony (PK-10: díly v pdf_compare podle šablony). */
  readonly name?: string;
  /** Válec vepsaný do kvádru (průměr dx, J3: krytka průchodky); chybí = kvádr. */
  readonly round?: boolean;
  /**
   * Těleso jiného tvaru (vlastní šablona PS3: válec v ose, vytažený obrys, profil po dráze): konvexní hranoly
   * v soustavě kusu (podstavy a, b); kvádr x…dz je pak jen obálka.
   */
  readonly pieces?: readonly { readonly a: readonly Vec3[]; readonly b: readonly Vec3[] }[];
  /** Těleso ze sítě trojúhelníků v soustavě kusu (navrh-3d-tvary T1); kvádr x…dz je pak jen obálka. */
  readonly mesh?: TriMesh;
  /** Těleso celé schované pod potahem čalounění: kreslí se jen v řezu. */
  readonly inside?: true;
  /** Údaje čalounění pro výpis (nese je pěna). */
  readonly cushion?: CushionInfo;
  /** Vrstva měkkého povrchu (podklad, potah, knoflíky, lem). */
  readonly layer?: true;
  /** Šňůra lemu: osa a povrch, po kterém vede (kreslí se podle podrobnosti). */
  readonly cord?: Cord;
  /** Díl čalounění ze skořepiny: povrch bez dutiny pro plochu potahu. */
  readonly skin?: TriMesh;
}

/**
 * Díl výřez (navrh-jednotny-predmet J2, Rozhodl Code J2 1): kvádr nebo válec v soustavě předmětu, který
 * předmět vyřízne v ploše, na které leží (dřez, varná deska). Horní podstava (z + dz) = líc plochy; válec má
 * průměr dx. Tělesa (`boxes`) se kreslí, díl výřez ne.
 */
export interface ItemCut {
  /** Obdélník, kruh (průměr dx), nebo obrys `points` (PS3: vytažený obrys s osou z). */
  readonly shape: 'rect' | 'circle' | 'polygon';
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly dx: number;
  readonly dy: number;
  readonly dz: number;
  /** Zaoblení rohů obdélníku (mm). */
  readonly radius: number;
  /** Obrys v soustavě kusu (jen `polygon`). */
  readonly points?: readonly Vec2[];
  /** Kus otočený na svislé ploše: natočení obdélníku dx × dz v ní (°); chybí = 0. */
  readonly angle?: number;
}

export type SymbolDetail = 'coarse' | 'medium' | 'fine';
/** Značka ve třech podrobnostech. */
export type ItemSymbol = Readonly<Record<SymbolDetail, readonly SymbolShape[]>>;

/**
 * Výstup šablony: tělesa a půdorysná značka (x po šířce, y od zad k čelu). Pohled a řez kreslí tělesa
 * (STAV-predmety P2 1).
 */
export interface ItemShape {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly boxes: readonly ItemBox[];
  /** Díly výřez; chybí = předmět nic nevyřízne. */
  readonly cuts?: readonly ItemCut[];
  /** Kus osazený jinak, než je šablona nakreslená: líc desky v soustavě kusu (item/seating/shape.ts). */
  readonly seat?: SeatedFace;
  readonly plan: ItemSymbol;
}
