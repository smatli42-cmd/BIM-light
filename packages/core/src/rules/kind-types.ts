// Sloupce tabulky „pravidlo × druh prvku“ (základ 7) a registru druhů prvků (revize 01-10, 06-4): co o každém
// druhu musí vědět průřezové služby – kde leží v modelu, čemu patří, jak se vybírá, skrývá, maže a kótuje.
// Řádky jsou v kinds-*.ts (po skupinách druhů), tabulku skládá cross-rules.ts.
import type { RecordPart } from '../integrity/names.ts';
import type { Category } from '../model/categories.ts';
import type { SelectionKey } from '../transform/types.ts';
import type { WallEdge } from '../wall/edges.ts';

/** Všechny druhy prvků modelu: každý záznam s vlastním id, který není typ, nastavení ani pohled. */
export type ElementKind =
  | 'wall'
  | 'slab'
  | 'roof'
  | 'beam'
  | 'stair'
  | 'railing'
  | 'cabinet'
  | 'item'
  | 'worktop'
  | 'footing'
  | 'ceiling'
  | 'beamBox'
  | 'roofFrame'
  | 'dormer'
  | 'opening'
  | 'slabOpening'
  | 'drain'
  | 'room'
  | 'electro'
  | 'group'
  | 'dimension'
  | 'planLevelDim'
  | 'tag'
  | 'draft'
  | 'symbol'
  | 'section'
  | 'levelDim'
  | 'sectionDim'
  | 'compositionTag';

/** Druhy bodů a čar pro přichytávání (katalog kreslení, část 2, pořadí priorit). */
export type SnapKind = 'endpoint' | 'intersection' | 'midpoint' | 'center' | 'quadrant' | 'face' | 'axis';

/** Co se při smazání prvku smaže s ním. */
export type DeleteCascade = 'dimensions' | 'connections' | 'openings' | 'tags' | 'electro';

/**
 * Čemu prvek patří: `storey` = podlaží (pole `storeyId`), `owner` = podlaží nebo řezu (pole `owner`, 2D
 * kresba), `section` = řezu (pole `sectionId`), `roof` = střeše (pole `roofId`; podlaží má od ní),
 * `building` = celé budově (řez: značka je na všech podlažích, která protíná).
 */
export type KindHome = 'storey' | 'owner' | 'section' | 'roof' | 'building';

/**
 * Skrytí a izolace v pohledu: `self` = skrývá se sám; `host` = sám, nebo se svým hostitelem (otvor se stěnou,
 * značka se stěnou); `stay` = volná anotace – skryje ji jen výslovné skrytí, izolace jiných prvků ji nechá;
 * `never` = vlastní kresbu v půdorysu nemá, nebo ji pohled neumí vynechat (krov, vikýř, skupina, anotace řezu).
 */
export type ViewHide = 'self' | 'host' | 'stay' | 'never';

/** Druh člena skupiny (výškové kóty a popisy v řezu jdou pod jedním druhem). */
export type MemberKind =
  | 'wall'
  | 'slab'
  | 'roof'
  | 'beam'
  | 'stair'
  | 'railing'
  | 'cabinet'
  | 'worktop'
  | 'item'
  | 'opening'
  | 'slabOpening'
  | 'room'
  | 'dimension'
  | 'levelDim'
  | 'electro'
  | 'group';

/**
 * Spojování řezaných kusů v řezu podle priorit spojování materiálů (navrh-schodiste-materialy-rez 3.2):
 * `order` = pořadí druhu při stejné úrovni materiálu (vyšší ořízne nižší), `resolve` = překryvy druhu se
 * řeší v řezu (u stěn a desek je řeší už geometrie napojení – junction –, proto jen páry s druhem `resolve`).
 */
export interface SectionJoin {
  readonly order: number;
  readonly resolve: boolean;
  /** Druhy, které ořízne vždy, i když mají materiál vyšší úrovně (základ prochází deskou). */
  readonly through?: readonly string[];
}

export interface CrossRules {
  /** Část modelu, kde záznamy druhu leží; v části `elements` určuje druh pole `category` záznamu. */
  readonly part: RecordPart;
  /** Kategorie (základ 2) pro vrstvu a grafiku; null = druh vlastní kresbu nemá. */
  readonly category: Category | null;
  /** Anotace (základ 28): viditelnost a zámek řídí skupina anotací záznamu (`annotationLayerId`), ne kategorie. */
  readonly annotation: boolean;
  readonly home: KindHome;
  /** Má vazbu výšky na podlaží (`height`, základ 12): může procházet více podlažími. */
  readonly heightBound: boolean;
  /** Část modelu s typy druhu (záznam má pole `typeId`); null = bez typu nebo typ jinde. */
  readonly typePart: RecordPart | null;
  /** Klíč ve výběru pro přesun, kopii a výběr rámečkem (`SELECTION_KEYS`); null = do výběru nepatří. */
  readonly selectionKey: SelectionKey | null;
  /** Pod jakým druhem je členem skupiny; null = členem být nemůže. */
  readonly groupMember: MemberKind | null;
  readonly viewHide: ViewHide;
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
  /**
   * Typ nese osazení do nábytku (na desku / zapuštěné / pod desku, item/seating): každý předmět, který jde do desky
   * nebo dílce zapustit, ho musí mít (rozhodnutí uživatele 2026-12-22, k základu 19; hlídá item/seating/rule.test.ts).
   */
  readonly seating: boolean;
  /** Lze vybrat ve výkresu (pokud vrstva není zamčená). */
  readonly selectable: boolean;
  /** Spojování v řezu podle priorit; null = neúčastní se (trámy mají vlastní pravidla, beam-joins.ts). */
  readonly sectionJoin: SectionJoin | null;
}

/** Výchozí hodnoty řádku: druh bez kót, přichytávání a hostitelů (řádek přepíše, co platí jinak). */
export const PLAIN_RULES = {
  annotation: false,
  heightBound: false,
  typePart: null,
  selectionKey: null,
  groupMember: null,
  dimensionFaces: [],
  lengthDimension: false,
  angularDimension: false,
  lockable: false,
  snaps: [],
  movable: true,
  offsettable: false,
  deletable: true,
  onDelete: [],
  hosts: [],
  seating: false,
  selectable: true,
  sectionJoin: null,
} as const satisfies Partial<CrossRules>;
