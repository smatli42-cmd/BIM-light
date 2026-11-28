// Průřezová pravidla na jednom místě (základ 7): tabulka „pravidlo × typ prvku“.
// Kóty, zámky, přichytávání, posuny, mazání a hostitelé se řídí touto tabulkou, ne kódem v prvcích.
// Nový typ prvku = nový řádek tabulky.
import type { WallEdge } from '../wall/edges.ts';

export type ElementKind =
  'wall' | 'slab' | 'roof' | 'beam' | 'opening' | 'room' | 'dimension' | 'tag' | 'electro';

/** Druhy bodů a čar pro přichytávání (katalog kreslení, část 2, pořadí priorit). */
export type SnapKind = 'endpoint' | 'intersection' | 'midpoint' | 'center' | 'quadrant' | 'face' | 'axis';

/** Co se při smazání prvku smaže s ním. */
export type DeleteCascade = 'dimensions' | 'connections' | 'openings' | 'tags' | 'electro';

export interface CrossRules {
  /** Na co jde navázat kóta (líce, osa, čela volných konců). */
  readonly dimensionFaces: readonly WallEdge[];
  /** Může mít délkovou kótu. */
  readonly lengthDimension: boolean;
  /** Může mít úhlovou kótu. */
  readonly angularDimension: boolean;
  /** Může být držen zamčenou kótou (zámek je omezení modelu). */
  readonly lockable: boolean;
  /** Body a čáry pro přichytávání v pořadí priority. */
  readonly snaps: readonly SnapKind[];
  /** Jde posunout / otočit / zrcadlit příkazem. */
  readonly movable: boolean;
  /** Jde odsadit kolmo. */
  readonly offsettable: boolean;
  readonly deletable: boolean;
  readonly onDelete: readonly DeleteCascade[];
  /** Co může tento prvek hostit (napojení konce, otvory). */
  readonly hosts: readonly ElementKind[];
  /** Lze vybrat ve výkresu (pokud vrstva není zamčená). */
  readonly selectable: boolean;
}

export const CROSS_RULES: Readonly<Record<ElementKind, CrossRules>> = {
  wall: {
    dimensionFaces: ['ref', 'opp', 'axis', 'start', 'end'],
    lengthDimension: true,
    angularDimension: true,
    lockable: true,
    snaps: ['endpoint', 'intersection', 'midpoint', 'center', 'quadrant', 'face', 'axis'],
    movable: true,
    offsettable: true,
    deletable: true,
    onDelete: ['dimensions', 'connections', 'openings', 'tags', 'electro'],
    hosts: ['wall', 'opening', 'electro'],
    selectable: true,
  },
  /** Deska (D1, D3): s deskou zaniknou její otvory (otvor bez hostitele); kóty k hranám přijdou s D4. */
  slab: {
    dimensionFaces: [],
    lengthDimension: false,
    angularDimension: false,
    lockable: false,
    snaps: ['endpoint', 'midpoint'],
    movable: true,
    offsettable: false,
    deletable: true,
    onDelete: ['openings'],
    hosts: ['opening'],
    selectable: true,
  },
  /** Střecha (rozhodnutí 11, S1): roviny se počítají; střešní okna a vikýře (hostitel) přijdou později. */
  roof: {
    dimensionFaces: [],
    lengthDimension: false,
    angularDimension: false,
    lockable: false,
    snaps: ['endpoint', 'midpoint'],
    movable: true,
    offsettable: false,
    deletable: true,
    onDelete: [],
    hosts: [],
    selectable: true,
  },
  /** Trám krovu (rozhodnutí 11, S4a): body osy se přichytávají; kóty a hostitelé (výměny) přijdou s S4b–d. */
  beam: {
    dimensionFaces: [],
    lengthDimension: false,
    angularDimension: false,
    lockable: false,
    snaps: ['endpoint', 'midpoint'],
    movable: true,
    offsettable: false,
    deletable: true,
    onDelete: [],
    hosts: [],
    selectable: true,
  },
  /** Místnost (prvky stavby 9): obrys se počítá ze stěn, posouvá se jen razítko; maže se sama. */
  room: {
    dimensionFaces: [],
    lengthDimension: false,
    angularDimension: false,
    lockable: false,
    snaps: [],
    movable: false,
    offsettable: false,
    deletable: true,
    onDelete: [],
    hosts: [],
    selectable: true,
  },
  opening: {
    dimensionFaces: ['start', 'end'],
    lengthDimension: false,
    angularDimension: false,
    lockable: true,
    snaps: ['endpoint', 'midpoint'],
    movable: true,
    offsettable: false,
    deletable: true,
    onDelete: ['dimensions'],
    hosts: [],
    selectable: true,
  },
  dimension: {
    dimensionFaces: [],
    lengthDimension: false,
    angularDimension: false,
    lockable: false,
    snaps: [],
    movable: true,
    offsettable: true,
    deletable: true,
    onDelete: [],
    hosts: [],
    selectable: true,
  },
  /** Značka typu stěny (Z8): jde se stěnou (poloha je vázaná na stěnu), maže se příkazem. */
  tag: {
    dimensionFaces: [],
    lengthDimension: false,
    angularDimension: false,
    lockable: false,
    snaps: [],
    movable: false,
    offsettable: false,
    deletable: true,
    onDelete: [],
    hosts: [],
    selectable: false,
  },
  /**
   * Elektro prvek (koncepce 3): na líci stěny jde se stěnou a zaniká s ní (follow.ts), na stropě stojí
   * v bodě; posun a smazání příkazem. Výběr ve výkresu přijde s nástroji elektra.
   */
  electro: {
    dimensionFaces: [],
    lengthDimension: false,
    angularDimension: false,
    lockable: false,
    snaps: ['center'],
    movable: true,
    offsettable: false,
    deletable: true,
    onDelete: [],
    hosts: [],
    selectable: false,
  },
};

export const rulesFor = (kind: ElementKind): CrossRules => CROSS_RULES[kind];
