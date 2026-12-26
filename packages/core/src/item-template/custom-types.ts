// Vlastní šablona jako data (navrh-p2b-sablony 4.1–4.2, PS2) s funkcí a uložením (navrh-jednotny-predmet
// 3.2–3.3, J6). Šablona je položka projektu `model.itemTemplates`; typ předmětu na ni odkazuje
// `source.custom`. Adaptér (adapter.ts) z ní udělá stejné `ItemTemplate` jako vestavěné šablony.
import type { Id } from '../ids/index.ts';
import type { ItemFunction } from '../item/functions.ts';
import type { SeatingKind } from '../item/seating/types.ts';
import type { ItemIfcClass } from '../item/types.ts';
import type { ParamDef } from './measures.ts';
import type { CheckDef, DerivedDef } from './relations.ts';
import type { CushionShape } from './cushion-types.ts';
import type { LoftShape } from './loft-types.ts';
import type { SweepShape } from './sweep-types.ts';
import type { TrimShape } from './trim-types.ts';

export {
  SHELL_SIDES,
  type LoftHollow,
  type LoftSection,
  type LoftShape,
  type LoftShell,
} from './loft-types.ts';

/** Vzorec (text) nebo číslo. */
export type Formula = string | number;

/** Osa válce a vytažení (soustava kusu: x po šířce, y od zad dopředu, z nahoru). */
export type PartAxis = 'x' | 'y' | 'z';
export const PART_AXES: readonly PartAxis[] = ['x', 'y', 'z'];

/**
 * Obrys vytažení a profil rotace (navrh-p2b-sablony 4.2, PS3): profil knihovny, nebo body [u, v] ve vzorcích v rovině kolmé
 * k ose (osa z → [x, y], osa y → [x, z], osa x → [y, z]); `bulges` = vyboulení hran jako u obrysu profilu.
 */
export type ContourSrc =
  | { readonly profileId: Id }
  | { readonly points: readonly (readonly [Formula, Formula])[]; readonly bulges?: readonly number[] }
  | ContourFunction
  | ContourOffset;

/**
 * Obrysová funkce (navrh-3d-tvary 5.5, T3) se středem v počátku; u „D“ je počátek střed rovných zad (v = 0) a obrys
 * jde dopředu. Míry jsou vzorce v mm: šířka (u), hloubka (v), pak zaoblení / exponent / délka rovných boků.
 */
export type ContourFunction =
  /** [š, h, r], nebo [š, h, r zadních rohů, r předních rohů]. */
  | { readonly roundRect: readonly Formula[] }
  | { readonly ellipse: readonly Formula[] }
  /** [š, h, n]: n = 2 elipsa, 4–6 „polštář“. */
  | { readonly superellipse: readonly Formula[] }
  /** [š, h, rovné boky], nebo [š, h, rovné boky, n předku] – rovná záda, boky a oblý předek. */
  | { readonly dShape: readonly Formula[] };

/** Odsazený obrys: `by` dovnitř (záporné ven). */
export interface ContourOffset {
  readonly offset: ContourSrc;
  readonly by: Formula;
}

/**
 * Kreslení hrany (STAV-tvary-3d H): chybí = zlom ostřejší než 25° se kreslí sám; true = v půdorysu a pohledu vždy, ve
 * 3D jen kde je povrch opravdu zlomený; "always" = i ve 3D vždy; false = nikde.
 */
export type EdgeMark = boolean | 'always';
export const isEdgeMark = (v: unknown): v is EdgeMark => typeof v === 'boolean' || v === 'always';

/** Bod dráhy profilu ve vzorcích, od počátku dílu. */
export interface PathPoint {
  readonly x: Formula;
  readonly y: Formula;
  readonly z: Formula;
}

/**
 * Tvar dílu: kvádr, zaoblený kvádr (PS2); válec vepsaný do kvádru dílu, vytažený obrys a profil po dráze (PS3).
 * Vytažení `stretch` natáhne obrys do obdélníku dílu, `exact` drží míry obrysu (rozměry kolmo k ose se neberou).
 * Rotace profilu, trubka (navrh-3d-tvary T2) a přechod mezi obrysy (T3, po dráze P) jsou sítě trojúhelníků; rozměry dílu se nezadávají.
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
    }
  | {
      readonly kind: 'revolve';
      /** Osa rotace; prochází bodem dílu x, y, z. */
      readonly axis: PartAxis;
      /** Profil [poloměr od osy, výška podél osy] v mm (uzavřený obrys). */
      readonly profile: ContourSrc;
      /** Odsazení profilu od osy (mm), hlavně pro profil knihovny. */
      readonly offset?: Formula;
      /** Úhel rotace 1–360° (výchozí 360) a začátek od první příčné osy. */
      readonly angle?: Formula;
      readonly start?: Formula;
      /** Dílků celého kruhu (výchozí 48). */
      readonly segments?: number;
      /** Měřítko kolmo na osu (osa z → [x, y], y → [x, z], x → [y, z]): ovál. */
      readonly scale?: readonly [Formula, Formula];
      /** Další vyznačené hrany: indexy bodů profilu (ostré zlomy jsou vyznačené samy), nebo { at, edge }. */
      readonly edges?: readonly (number | ProfileEdge)[];
    }
  | {
      readonly kind: 'tube';
      /** Vnější průměr. */
      readonly d: Formula;
      /** Tloušťka stěny; chybí nebo 0 = plná tyč. */
      readonly wall?: Formula;
      readonly path: readonly PathPoint[];
      /** Poloměr ohybů v ose trubky; chybí nebo 0 = lomy na pokos. */
      readonly bend?: Formula;
      /** Dílků obvodu (výchozí 24). */
      readonly segments?: number;
    }
  | LoftShape
  | SweepShape
  | TrimShape
  | CushionShape;

/** Hrana v bodě profilu rotace: index bodu a způsob kreslení. */
export interface ProfileEdge {
  readonly at: number;
  readonly edge: EdgeMark;
}

export type PartShapeKind = PartShape['kind'];
export const PART_SHAPE_KINDS: readonly PartShapeKind[] = [
  'box',
  'roundedBox',
  'cylinder',
  'extrusion',
  'pathProfile',
  'revolve',
  'tube',
  'loft',
  'sweep',
  'trim',
  'cushion',
];
/** Tvary, které jsou síť trojúhelníků – výřez je neumí a rozměry dílu se nezadávají (kromě `cushion`). */
export const MESH_SHAPE_KINDS: readonly PartShapeKind[] = [
  'revolve',
  'tube',
  'loft',
  'sweep',
  'trim',
  'cushion',
];

/** Role dílu, který se nekreslí jako těleso, ale vyřízne otvor v hostiteli (J6). */
export const CUT_ROLE = 'výřez';

/** Role dílu, který se nekreslí a odečte se z ostatních dílů předmětu (fáze B; Void v Revitu). */
export const VOID_ROLE = 'odečíst';

/** Sloučení dílu s jiným (STAV-tvary-3d J): cílový díl a poloměr zaoblení spoje. */
export interface PartJoin {
  readonly to: string;
  readonly radius: Formula;
}

/** Díl šablony (návrh 4.2); osy jako ItemBox: x po šířce od levé hrany, y od zad dopředu, z od spodku. */
export interface PartDef {
  readonly id: string;
  readonly name: string;
  /** Role materiálu z `roles`, `výřez` (otvor v hostiteli), nebo `odečíst` (z ostatních dílů). */
  readonly role: string;
  /** Jen role `odečíst`: id dílů, ze kterých se odečte; chybí = ze všech, kterých se dotýká. */
  readonly from?: readonly string[];
  readonly shape: PartShape;
  readonly x: Formula;
  readonly y: Formula;
  readonly z: Formula;
  /** Sloučit s jiným dílem do jednoho tělesa a spoj zaoblit poloměrem (0 = ostrý spoj). */
  readonly join?: PartJoin;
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

export { ITEM_FUNCTIONS, type ItemFunction } from '../item/functions.ts';

/**
 * Povolená uložení kusu (navrh-jednotny-predmet 3.2); `slot` = v přihrádce skříně; `front` = úchytka čela
 * skříně (KOV): kus se nevkládá, typ vybírá pravidlo pole čel (cabinet.setSpace › handle); `tableBase` = podnož
 * stolu nebo skříně, `shelfSupport` = podpěra police (STAV-tvary-3d D, furniture-part.ts), `upholstery` = čalounění
 * desky, `leg` = noha stolu, skříně nebo lavice.
 */
export const ITEM_MOUNT_KINDS = [
  'free',
  'faceTop',
  'faceBottom',
  'faceSide',
  'slot',
  'front',
  'tableBase',
  'shelfSupport',
  'upholstery',
  'leg',
] as const;
export type ItemMountKind = (typeof ITEM_MOUNT_KINDS)[number];

/** Osazení do desky nábytku (item/seating): povolené volby (první výchozí) a míry zapuštění ve vzorcích. */
export interface TemplateSeating {
  readonly kinds: readonly SeatingKind[];
  /** Zapuštěné: výchozí a největší výška nad deskou (chybí = 0 / skoro celý předmět). */
  readonly above?: Formula;
  readonly maxAbove?: Formula;
  /** Výška okraje, který sedí v desce; chybí = nejvyšší místo dílů (baterie by ho zvedla). */
  readonly rim?: Formula;
}

/** Míry (klíče), které díl nábytku převezme od stolu, police nebo desky; prázdné = vše pevné (furniture-part.ts). */
export interface TemplateTakes {
  readonly width?: string;
  /** U čalounění tloušťka: sama se nepřebírá, zadat ji jde v editoru nábytku. */
  readonly depth?: string;
  readonly height?: string;
  /** Podnož: doporučený počet pod jedním stolem (chybí = 1). */
  readonly count?: 1 | 2;
}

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
  /** Osazení do desky (jen s uložením `faceTop`); předmět s dílem `výřez` ho má mít. */
  readonly seating?: TemplateSeating;
  /** Díl nábytku: převzaté míry; chybí = podle názvů měr. */
  readonly takes?: TemplateTakes;
  readonly description?: string;
  readonly params: readonly ParamDef[];
  readonly derived?: readonly DerivedDef[];
  readonly checks?: readonly CheckDef[];
  readonly roles: readonly { readonly key: string; readonly label: string }[];
  readonly parts: readonly PartDef[];
}

/** Definice šablony bez id (vstup příkazů create / update a dotazu evaluate). */
export type CustomTemplateDef = Omit<CustomTemplate, 'id'>;
