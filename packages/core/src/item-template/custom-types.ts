// Vlastní šablona jako data (navrh-p2b-sablony 4.1–4.2, PS2) s funkcí a uložením (navrh-jednotny-predmet
// 3.2–3.3, J6). Šablona je položka projektu `model.itemTemplates`; typ předmětu na ni odkazuje
// `source.custom`. Adaptér (adapter.ts) z ní udělá stejné `ItemTemplate` jako vestavěné šablony.
import type { Id } from '../ids/index.ts';
import type { ItemIfcClass, ItemKind } from '../item/types.ts';
import type { ParamDef } from './measures.ts';
import type { CheckDef, DerivedDef } from './relations.ts';

/** Vzorec (text) nebo číslo. */
export type Formula = string | number;

/** Osa válce a vytažení (soustava kusu: x po šířce, y od zad dopředu, z nahoru). */
export type PartAxis = 'x' | 'y' | 'z';
export const PART_AXES: readonly PartAxis[] = ['x', 'y', 'z'];

/**
 * Obrys vytažení (navrh-p2b-sablony 4.2, PS3): profil knihovny, nebo body [u, v] ve vzorcích v rovině kolmé
 * k ose (osa z → [x, y], osa y → [x, z], osa x → [y, z]); `bulges` = vyboulení hran jako u obrysu profilu.
 */
export type ContourSrc =
  | { readonly profileId: Id }
  | { readonly points: readonly (readonly [Formula, Formula])[]; readonly bulges?: readonly number[] };

/** Bod dráhy profilu ve vzorcích, od počátku dílu. */
export interface PathPoint {
  readonly x: Formula;
  readonly y: Formula;
  readonly z: Formula;
}

/**
 * Tvar dílu: kvádr, zaoblený kvádr (PS2); válec vepsaný do kvádru dílu, vytažený obrys a profil po dráze (PS3).
 * Vytažení `stretch` natáhne obrys do obdélníku dílu, `exact` drží míry obrysu (rozměry kolmo k ose se neberou).
 */
export type PartShape =
  | { readonly kind: 'box' }
  | { readonly kind: 'roundedBox'; readonly r: Formula }
  | { readonly kind: 'cylinder'; readonly axis: PartAxis; readonly sides?: number }
  | {
      readonly kind: 'extrusion';
      readonly axis: PartAxis;
      readonly contour: ContourSrc;
      readonly fit: 'stretch' | 'exact';
    }
  | {
      readonly kind: 'pathProfile';
      readonly profileId: Id;
      readonly path: readonly PathPoint[];
      readonly closed?: boolean;
      /** Natočení průřezu kolem dráhy (°). */
      readonly roll?: number;
    };
export type PartShapeKind = PartShape['kind'];
export const PART_SHAPE_KINDS: readonly PartShapeKind[] = [
  'box',
  'roundedBox',
  'cylinder',
  'extrusion',
  'pathProfile',
];

/** Role dílu, který se nekreslí jako těleso, ale vyřízne otvor v hostiteli (J6). */
export const CUT_ROLE = 'výřez';

/** Díl šablony (návrh 4.2); osy jako ItemBox: x po šířce od levé hrany, y od zad dopředu, z od spodku. */
export interface PartDef {
  readonly id: string;
  readonly name: string;
  /** Role materiálu z `roles`, nebo `výřez`. */
  readonly role: string;
  readonly shape: PartShape;
  readonly x: Formula;
  readonly y: Formula;
  readonly z: Formula;
  /** Rozměry dílu; u vytažení `exact` kolmo k ose a u profilu po dráze se neberou (smí chybět). */
  readonly dx?: Formula;
  readonly dy?: Formula;
  readonly dz?: Formula;
  /** Vzorec ano/ne – díl jen někdy (Visible v Revitu). */
  readonly when?: Formula;
  /** Kopie: počet a posun mezi kopiemi; ve vzorcích dílu je `i` (0…n−1) a `n`. */
  readonly repeat?: {
    readonly count: Formula;
    readonly dx?: Formula;
    readonly dy?: Formula;
    readonly dz?: Formula;
  };
  /** Přidat zrcadlovou kopii podle osy kusu (střed obálky). */
  readonly mirror?: 'x' | 'y';
}

/** Funkce předmětu (navrh-jednotny-predmet 3.3): 6 hodnot. */
export const ITEM_FUNCTIONS = [
  'furniture',
  'appliance',
  'electrical',
  'fixture',
  'hardware',
  'accessory',
] as const;
export type ItemFunction = (typeof ITEM_FUNCTIONS)[number];

/** Funkce → druh předmětu (ItemKind) a výchozí IFC třída; typ ji smí upřesnit `ifcClass`. */
export const FUNCTION_INFO: Readonly<
  Record<ItemFunction, { readonly label: string; readonly kind: ItemKind; readonly ifc: ItemIfcClass }>
> = {
  furniture: { label: 'nábytek', kind: 'furniture', ifc: 'IfcFurniture' },
  appliance: { label: 'spotřebič', kind: 'appliance', ifc: 'IfcElectricAppliance' },
  electrical: { label: 'el. přístroj', kind: 'accessory', ifc: 'IfcOutlet' },
  fixture: { label: 'zařizovací předmět', kind: 'fixture', ifc: 'IfcFurniture' },
  hardware: { label: 'kování', kind: 'accessory', ifc: 'IfcDiscreteAccessory' },
  accessory: { label: 'doplněk', kind: 'accessory', ifc: 'IfcFurniture' },
};

/**
 * Povolená uložení kusu (navrh-jednotny-predmet 3.2); `slot` = v přihrádce skříně; `front` = úchytka čela
 * skříně (KOV): kus se nevkládá, typ vybírá pravidlo pole čel (cabinet.setSpace › handle).
 */
export const ITEM_MOUNT_KINDS = ['free', 'faceTop', 'faceBottom', 'faceSide', 'slot', 'front'] as const;
export type ItemMountKind = (typeof ITEM_MOUNT_KINDS)[number];

/** Vlastní šablona předmětu (návrh 4.1). */
export interface CustomTemplate {
  readonly id: Id;
  readonly name: string;
  /** Předpona označení typu (ST → ST1). */
  readonly markPrefix: string;
  readonly ifcPredefined?: string;
  /** Funkce (J6); chybí = nábytek. */
  readonly function?: ItemFunction;
  /** Upřesnění IFC třídy; chybí = podle funkce. */
  readonly ifcClass?: ItemIfcClass;
  /** Povolená uložení, první je výchozí; chybí = jen volně. */
  readonly mounts?: readonly ItemMountKind[];
  readonly description?: string;
  readonly params: readonly ParamDef[];
  readonly derived?: readonly DerivedDef[];
  readonly checks?: readonly CheckDef[];
  readonly roles: readonly { readonly key: string; readonly label: string }[];
  readonly parts: readonly PartDef[];
}

/** Definice šablony bez id (vstup příkazů create / update a dotazu evaluate). */
export type CustomTemplateDef = Omit<CustomTemplate, 'id'>;
