// Skříň na míru (docs/navrh-nabytek-na-miru.md, etapa N1): sestava dílců v lokální soustavě skříně. Dílec =
// obdélníková deska s rolí (korpus, záda, dvířka…), tloušťkou, polohou a natočením. Pomůcka „korpus“ dílce
// vygeneruje, pak se volně upravují. IFC: IfcFurniture (dílce později IfcSystemFurnitureElement, N4).
// Lokální soustava (Rozhodl Code 1): počátek = levý přední dolní roh při pohledu zepředu, x doprava po čele,
// y dozadu (hloubka, ke stěně), z nahoru od spodku skříně. Vše v mm, čistá JSON data.
import type { BoardMiter } from './miter.ts';
import type { Cutout } from '../cutout/types.ts';
import type { AtypLibraryLink } from '../furniture/library-link.ts';
import type { DimAnchor } from './dim-anchors.ts';
import type { CorpusLegs, PlinthStyle } from './plinth-types.ts';
export * from './plinth-types.ts';
import type { CabinetFitting } from './fittings.ts';
import type { FrontNode } from './front-grid.ts';
import type { CabinetGlazing } from './glazing.ts';
import type { CabinetHandleSpec } from './handle-type.ts';
import type { SpaceRail } from './rails.ts';
import type { CabinetProfilePart } from './profile-part.ts';
import type { BentBoard } from './bent-board.ts';
import type { SlatClad } from './slat-clad.ts';
import type { TableParams } from './table.ts';
import type { Contour } from '../profile/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { LibraryRef, Status, VariantRef } from '../model/types.ts';
import type { SharedBinding } from '../furniture-assembly/types.ts';
import type { GridNode } from '../panel-grid/types.ts';
import type { GraphicEffect } from '../style/types.ts';

/** Role dílce: podle ní materiál, dekor a hrana (legenda výkresu po skupinách, návrh kap. 3a). */
export type BoardRole =
  | 'carcass'
  | 'back'
  | 'door'
  | 'plinth'
  | 'filler'
  | 'shelfFixed'
  | 'shelfAdjustable'
  | 'cover'
  | 'drawerFront'
  | 'drawerBox'
  | 'panel'
  | 'mirror'
  | 'glass'
  | 'tableTop'
  | 'base';
export const BOARD_ROLES: readonly BoardRole[] = [
  'carcass',
  'back',
  'door',
  'plinth',
  'filler',
  'shelfFixed',
  'shelfAdjustable',
  'cover',
  'drawerFront',
  'drawerBox',
  'panel',
  'mirror',
  'glass',
  'tableTop',
  'base',
];

/**
 * Natočení dílce: `front` = svislý podélný (rovnoběžně s čelem: záda, dvířka, sokl; délka po x, šířka po z,
 * tloušťka po y), `side` = svislý příčný (bok, příčka; délka po y, šířka po z, tloušťka po x),
 * `flat` = vodorovný (dno, strop, police; délka po x, šířka po y, tloušťka po z).
 */
export type BoardOrientation = 'front' | 'side' | 'flat';
export const BOARD_ORIENTATIONS: readonly BoardOrientation[] = ['front', 'side', 'flat'];

/** Otevírání dvířek: závěs vlevo / vpravo při pohledu zepředu. */
export type DoorHinge = 'left' | 'right';
export const DOOR_HINGES: readonly DoorHinge[] = ['left', 'right'];

/**
 * Druh pantu čela (připomínka uživatele 2026-12-11 / 2): naložený = čelo zvenku přes bok korpusu (výchozí),
 * polonaložený = sousední čela sdílí příčku / bok a každé překrývá polovinu tloušťky, vložený = čelo uvnitř
 * korpusu mezi boky. Spára 3 mm zůstává.
 */
export type DoorOverlay = 'full' | 'half' | 'inset';
export const DOOR_OVERLAYS: readonly DoorOverlay[] = ['full', 'half', 'inset'];
export const OVERLAY_NAMES: Readonly<Record<DoorOverlay, string>> = {
  full: 'naložený',
  half: 'polonaložený',
  inset: 'vložený',
};

/** Dílec: deska v lokální soustavě skříně; (x, y, z) = roh s nejmenšími souřadnicemi. */
export interface Board {
  /** Id dílce v rámci skříně (d1, d2…). */
  readonly id: string;
  readonly role: BoardRole;
  /** Název dílce („bok levý“, „police 2“). */
  readonly name: string;
  readonly orientation: BoardOrientation;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** První rozměr v rovině desky (viz BoardOrientation). */
  readonly length: number;
  /** Druhý rozměr v rovině desky. */
  readonly width: number;
  readonly thickness: number;
  /** Jiný materiál než materiál role; chybí = podle role. */
  readonly materialId?: Id | null;
  /** Dvířka: strana závěsu (značka otevírání). */
  readonly hinge?: DoorHinge;
  /** Čelo (dvířka, zásuvka, výplň): druh pantu, podle něj rozměr a poloha. */
  readonly overlay?: DoorOverlay;
  /** Klíč dílce vygenerovaného z korpusu a přihrádek (bok-l, bar:0:1, shelf:1:0…); chybí = ruční dílec. */
  readonly gen?: string;
  /** Ručně upravený vygenerovaný dílec (zámek, základ 16): přestavba přihrádek ho nepřepíše. */
  readonly locked?: boolean;
  /**
   * Zámek ikonou (locked = true bez úpravy): dílec stojí i při změně rozměrů korpusu. Zámek z ruční úpravy
   * (bez `hold`) se s korpusem posune a natáhne o změnu (připomínka uživatele 2026-12-11 / 7).
   */
  readonly hold?: boolean;
  /** Průchozí výřezy v rovině dílce (u po délce, v po šířce od rohu dílce); chybí = žádné. */
  readonly cutouts?: readonly Cutout[];
  /** Spodek dílce bez společného soklu – dílec je zkrácený, protože pod ním jde vratka (plinth-cut.ts). */
  readonly floorZ?: number;
  /**
   * Obrys dílce v rovině (u, v) od rohu, obalový obdélník = length × width (A3b, board-outline.ts); chybí =
   * obdélník. Po tahu hrany se obrys protáhne (body za středem se posunou).
   */
  readonly outline?: Contour;
  /** Blok Editoru 2D, ve kterém se obrys kreslí (Upravit obrys); chybí = zatím neupravován. */
  readonly outlineBlockId?: Id;
  /** Profil hrany po hranách obrysu (index hrany → profil, edge-profile.ts; A3b); chybí = rovné hrany. */
  readonly edgeProfiles?: Readonly<Record<string, Id>>;
  /** Svislá deska s koncem na pokos 45° (sokl v rohu řad, miter.ts); chybí = kolmé konce. */
  readonly miter?: BoardMiter;
}

/**
 * Čelo přihrádky: žádné (otevřená), dvířka, pár dvířek, výplň (čelo bez otevírání), zásuvky × n, integrované
 * (dvířka nábytku na spotřebiči – myčka, lednice; bez pantů skříně, S2).
 */
export type SpaceFront = 'none' | 'door' | 'doors' | 'filler' | 'drawers' | 'integrated';
export const SPACE_FRONTS: readonly SpaceFront[] = [
  'none',
  'door',
  'doors',
  'filler',
  'drawers',
  'integrated',
];

/** Nejvíc zásuvek v jedné přihrádce. */
export const MAX_DRAWERS = 8;

/**
 * Přihrádka (navrh-editor-skrine 2.3): pole mřížky polí (základ 18) ve světlosti korpusu. Dělení přihrádek
 * je strom GridNode – sloupce oddělí příčka, řady pevná police; dělení s `bar` 0 je jen dělení čela.
 */
export interface CabinetSpace {
  readonly kind: 'panel';
  /** Stálé id přihrádky pro vazbu spotřebiče (`Item.mount.space`); chybí = nic se na ni neváže. */
  readonly id?: string;
  /** Počet nastavitelných polic rozložených v přihrádce. */
  readonly shelves: number;
  /** Výsuvné police (spodní z polic přihrádky, na výsuvech; shelves-gen.ts); chybí = žádná. */
  readonly pullOuts?: number;
  readonly front: SpaceFront;
  /** Jedna dvířka: strana závěsu. */
  readonly hinge?: DoorHinge;
  /** Druh pantu čela přihrádky (chybí = naložený). */
  readonly overlay?: DoorOverlay;
  /** Zásuvky: počet nad sebou (chybí = 3). */
  readonly drawers?: number;
  /** Poměry výšek čel zásuvek odspodu (fronta-nalezu-2 PK-7); platí, jen když jich je `drawers`. */
  readonly drawerHeights?: readonly number[];
  /** Délka výsuvu zásuvek (250–650 po 50 mm, kratší zásuvka kolem sifonu); chybí = podle hloubky. */
  readonly drawerDepth?: number;
  /** Šatní tyče přihrádky (pevné a výsuvné, rails.ts; atyp A2); chybí = žádná. */
  readonly rails?: readonly SpaceRail[];
  /** Úchytka čel přihrádky (kování, handles.ts); chybí = bez úchytky. */
  readonly handle?: CabinetHandleSpec;
  /** Prosklená dvířka (E4c): rámová nebo celoskleněná; chybí = plná dvířka. */
  readonly glazing?: CabinetGlazing;
  /** Styl čela z `model.frontStyles` (atyp A3c; dvířka i čela zásuvek); má přednost před `glazing`. */
  readonly styleId?: string;
}

export type SpaceNode = GridNode<CabinetSpace>;

/** Pohled skříně, kterému patří vlastní kóta: čelo (x, z), řez (y, z), půdorys (x, y) – lokální soustava. */
export type CabinetDimView = 'front' | 'section' | 'plan';
export const CABINET_DIM_VIEWS: readonly CabinetDimView[] = ['front', 'section', 'plan'];

/**
 * Vlastní kóta pohledu skříně – řetězová (připomínka uživatele 2026-12-11 – 4): body v lokální soustavě
 * pohledu (aspoň dva), kóta vodorovná / svislá podle prvního a posledního bodu, offset = odsazení kótovací
 * čáry od prvního bodu (mm, libovolně daleko mimo skříň).
 */
export interface CabinetDim {
  readonly id: string;
  readonly view: CabinetDimView;
  readonly points: readonly Vec2[];
  readonly offset: number;
  /** Řídicí kóta (A1a): odkaz bodu na hranu dílce po bodech; null / chybí = volný bod. */
  readonly anchors?: readonly (DimAnchor | null)[];
  /** Zámek úseku (pořadí podél kóty): posun dílce jednoho konce posune i druhý. */
  readonly locked?: readonly boolean[];
}

/** Nastavení role ve skříni: materiál, dekor, hrana a výchozí tloušťka (legenda výkresu). */
export interface RoleSpec {
  readonly materialId: Id | null;
  readonly thickness: number;
  /** Barva nebo dekor („bílá“, „dub“). */
  readonly decor: string;
  /** Hrana („ABS 2 mm bílá“). */
  readonly edge: string;
}

/** Strana skříně (při pohledu zepředu), na které je ruční šikmina nejníž. */
export type SlopeLow = 'back' | 'front' | 'left' | 'right';
export const SLOPE_LOWS: readonly SlopeLow[] = ['back', 'front', 'left', 'right'];

/** Ruční šikmina (zámek, základ 16): rovina kolmá na stranu skříně, střecha ji nepřepisuje. */
export interface ManualSlope {
  readonly low: SlopeLow;
  /** Sklon od vodorovné, °. */
  readonly angle: number;
  /** Výška šikminy (horní líc zaklopení) na nízké straně nad spodkem skříně, mm. */
  readonly height: number;
}

/**
 * Šikmina skříně pod střechou (připomínka uživatele 2026-12-11): bez ruční šikminy se bere ze spodního líce
 * střechy (posunutého o odsazení); zaklopení = šikmý dílec pod šikminou, který skříň nahoře uzavře.
 */
export interface CabinetSlope {
  /** Odsazení šikminy od spodního líce střechy, kolmo na střechu, mm (jen šikmina podle střechy). */
  readonly offset: number;
  /** Zaklopit šikminu dílcem role „zaklopení“. */
  readonly cover: boolean;
  /** Ruční šikmina se zámkem; null = podle střechy. */
  readonly manual: ManualSlope | null;
}

/** Parametry pomůcky „korpus“ (poslední použité; podle nich se korpus přegeneruje). */
export interface CorpusParams {
  readonly width: number;
  readonly height: number;
  /** Celková hloubka včetně dvířek. */
  readonly depth: number;
  /** Výška soklu; 0 = bez soklu. */
  readonly plinth: number;
  /** Sokl předsazený (líc s lícem čel, přes celou šířku); chybí = zapuštěný mezi boky za čely. */
  readonly plinthStyle?: PlinthStyle;
  /** Nožky a soklová lišta (jen sokl na nožkách, legs.ts); chybí = výchozí podle pravidla. */
  readonly legs?: CorpusLegs;
  readonly shelves: number;
  /** Počet dvířek: 0, 1 nebo 2 (dvoukřídlá od krajů ke středu). */
  readonly doors: 0 | 1 | 2;
  /** Jednokřídlá dvířka: strana závěsu. */
  readonly hinge?: DoorHinge;
  /** Dolištování (připomínka uživatele 2026-12-11 / 6): šířky lišt vlevo, vpravo a nahoře (mm). */
  readonly fillers?: CabinetFillers;
  /** Nahoře dvě nosné lišty místo stropu (skříňka pod dřez, pod pracovní deskou); chybí = strop. */
  readonly top?: 'rails';
}

/** Šířky lišt dolištování (mm); chybí / 0 = bez lišty. */
export interface CabinetFillers {
  readonly left?: number;
  readonly right?: number;
  readonly top?: number;
}

/**
 * Typ skříně – položka knihovny skříní (připomínka uživatele 2026-12-11 – 2; základ 21 typ = kopie s odkazem
 * na knihovnu): uložené tělo skříně bez umístění. Vložení do projektu = nová skříň s kopií těla; přenáší se
 * šablonou a „Převzít nastavení“ jako ostatní typy (část cabinetTypes).
 */
export interface CabinetType {
  readonly id: Id;
  readonly name: string;
  /** Kategorie v nabídce Nábytek (catalog.ts, CABINET_CATEGORIES); chybí = Vlastní. */
  readonly category?: string;
  readonly source?: LibraryRef;
  readonly body: CabinetBody;
}

/** Skříň bez umístění a stavu (tělo typu skříně). */
export type CabinetBody = Omit<
  Cabinet,
  'id' | 'ifcClass' | 'category' | 'discipline' | 'status' | 'variant' | 'storeyId' | 'position' | 'angle'
>;

export interface Cabinet {
  readonly id: Id;
  readonly ifcClass: 'IfcFurniture';
  readonly category: 'furniture';
  readonly discipline: string;
  readonly status: Status;
  readonly variant: VariantRef;
  readonly storeyId: Id;
  /** Počátek lokální soustavy v půdorysu (levý přední dolní roh). */
  readonly position: Vec2;
  /** Natočení osy x (šířky) od osy x projektu, ve stupních proti směru hodin. */
  readonly angle: number;
  /** Spodek skříně nad podlahou podlaží (mm). */
  readonly elevation: number;
  /** Označení atypu (A12). */
  readonly mark: string;
  /** Označení zapsal člověk (K1): číslování ho nemění. Chybí = číslo přidělil program. */
  readonly manualMark?: true;
  readonly name: string;
  readonly roles: Readonly<Record<BoardRole, RoleSpec>>;
  readonly boards: readonly Board[];
  readonly corpus?: CorpusParams;
  /** Přihrádky (strom dělení); chybí = jedna přihrádka podle korpusu (police a dvířka z `corpus`). */
  readonly spaces?: SpaceNode;
  /** Nezávislá čela (atyp A2, Rozhodl Code 7): mřížka čel přes celé čelo skříně; chybí = čela z přihrádek. */
  readonly fronts?: FrontNode;
  /** Posuvné dveře přes celé čelo (sliding.ts); mají přednost před čely přihrádek; chybí = bez nich. */
  readonly sliding?: SlidingDoors;
  /** Vlastní kóty pohledů skříně (editor; později výkres atypu). */
  readonly dims?: readonly CabinetDim[];
  /** Smazané automatické kóty (klíče z cabinetAutoDims, např. „čelo:dílce-š/side-l~bar:r:0“); obnoví cabinet.resetAutoDims. */
  readonly hiddenDims?: readonly string[];
  /** Řez v editoru skříně: vzdálenost od levého boku (mm); chybí = střed šířky. */
  readonly editorCut?: number;
  /** Klíče vygenerovaných dílců, které uživatel smazal – přestavba je znovu nevytvoří. */
  readonly removed?: readonly string[];
  /** Šikmina; chybí = podle střechy, bez odsazení, zaklopená. */
  readonly slope?: CabinetSlope;
  readonly graphicOverride?: GraphicEffect;
  /** Pohledy výkresu atypu (cabinet.createDrawingViews); odkaz bez cíle se ignoruje a založí znovu. */
  readonly drawing?: CabinetDrawingRefs;
  /** Kování na dílcích (E4b): konzole, trny, háčky, věšáková lišta, úchyt zrcadla; chybí = žádné. */
  readonly fittings?: readonly CabinetFitting[];
  /** Profilové dílce (lišty z profilu po dráze, A3b, profile-part.ts); chybí = žádné. */
  readonly profileParts?: readonly CabinetProfilePart[];
  /** Ohýbané desky po dráze (A3d, bent-board.ts); chybí = žádné. */
  readonly bentBoards?: readonly BentBoard[];
  /** Lamelové obklady (A3d, slat-clad.ts); chybí = žádné. */
  readonly slatClads?: readonly SlatClad[];
  /** Druh atypu (A4): stůl má vlastní generátor (table.ts) místo korpusu; chybí = skříň. */
  readonly kind?: 'cabinet' | 'table';
  /** Parametry stolu (deska, podnož z profilu); jen u druhu table. */
  readonly table?: TableParams;
  /** Společný díl sestavy (A5c): poloha a dílce se počítají z kusů sestavy; chybí = samostatný atyp. */
  readonly shared?: SharedBinding;
  /** Vlastní sokl skříně skrytý společným soklem sestavy (A5c) – po zrušení soklu se vrátí. */
  readonly plinthShared?: boolean;
  /** Odkaz na položku knihovny Moje atypy (A5b); chybí = atyp vznikl v projektu. */
  readonly library?: AtypLibraryLink;
}

/** Montáž posuvných dveří: mezi boky (kolejnice pod stropem a na dně) / před korpusem (přes boky). */
export type SlidingMount = 'inset' | 'front';
export const SLIDING_MOUNTS: readonly SlidingMount[] = ['inset', 'front'];
/** Výplň křídla: deska (dekor čel) / zrcadlo nebo sklo v hliníkovém rámu. */
export type SlidingFill = 'board' | 'mirror' | 'glass';
export const SLIDING_FILLS: readonly SlidingFill[] = ['board', 'mirror', 'glass'];
/** Nosná kolejnice: spodní (křídlo jede po vozících dole, nahoře vodítka) / horní (křídlo visí). */
export type SlidingCarrier = 'bottom' | 'top';
export const SLIDING_CARRIERS: readonly SlidingCarrier[] = ['bottom', 'top'];

/** Posuvné dveře skříně (Rozhodl Code STAV-nabytek-atyp, posuvné dveře). */
export interface SlidingDoors {
  /** Počet křídel (2–6). */
  readonly leaves: number;
  /** Počet kolejí (2 nebo 3); křídlo i jede na koleji i % tracks (0 = zadní). */
  readonly tracks: number;
  /** Překryv sousedních křídel (mm). */
  readonly overlap: number;
  readonly mount: SlidingMount;
  readonly fill: SlidingFill;
  readonly carrier: SlidingCarrier;
}

/** Odkazy skříně na pohledy výkresu atypu (N2a, STAV-nabytek 82). */
export interface CabinetDrawingRefs {
  readonly planViewId?: Id;
  readonly frontId?: Id;
  readonly sectionId?: Id;
  /** Poloha řezu B od levého konce atypu (mm); chybí = střed šířky. */
  readonly sectionAt?: number;
  /** Další řezy (C, D …) s polohou od levého konce atypu (fronta-nalezu-2 PK2-5). */
  readonly sections?: readonly { readonly id: Id; readonly at: number }[];
  readonly legendId?: Id;
}
