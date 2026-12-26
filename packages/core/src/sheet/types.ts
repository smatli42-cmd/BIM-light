// Výkresy (listy) a jejich složky (návrh výkresových listů 3.3–3.7, etapa V2). Výkres = formát + razítko +
// kresby; kresba je živý odkaz na pohled (uložený pohled podlaží, řez / pohled, výkres místnosti), nic se
// neukládá jako obrázek (základ 4). Měřítko a výřez patří pohledu (Rozhodl Code návrhu 3).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { SheetTurn } from './turn.ts';

/**
 * Druh pohledu, který kresba ukazuje: uložený pohled podlaží, řez / pohled, výkres místnosti (obkladu), výkaz
 * nebo legenda (tabulka v mm papíru, V3), uložený 3D pohled (čárová kresba těles).
 */
export type SheetSourceKind = 'view' | 'section' | 'roomElevation' | 'schedule' | 'view3d';
export const SHEET_SOURCE_KINDS: readonly SheetSourceKind[] = [
  'view',
  'section',
  'roomElevation',
  'schedule',
  'view3d',
];

/**
 * Výkaz na papíře: tabulka se láme do sloupců vedle sebe, karty do řad. Buď ručně (`columnHeight`, `perRow`), nebo
 * podle místa na listu: `area` = volné místo (mm papíru), `page` = kolikátou část list nese (od nuly), `set` = které
 * listy patří k sobě (tentýž výkaz může být na výkresech víckrát).
 */
export interface ScheduleLayout {
  /** Nejvyšší sloupec tabulky (mm papíru); chybí = neláme se. */
  readonly columnHeight?: number;
  /** Kolik karet je v řadě; chybí = výchozí počet. */
  readonly perRow?: number;
  readonly area?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly page?: number;
  readonly set?: Id;
}

export interface SheetSource {
  readonly kind: SheetSourceKind;
  readonly id: Id;
  /** Jen výkaz: jak se láme a která jeho část na list patří; chybí = celý v jednom kuse. */
  readonly layout?: ScheduleLayout;
}

/** Kresba na výkrese: bod pohledu `anchor` (mm v souřadnicích jeho kresby) leží na papíře v bodě `at` (mm). */
export interface SheetDrawing {
  readonly id: Id;
  readonly source: SheetSource;
  /** Bod kresby pohledu, který se drží na místě (střed při umístění; změna výřezu obsah nepohne). */
  readonly anchor: Vec2;
  /** Poloha bodu `anchor` na papíře (mm od levého dolního rohu listu). */
  readonly at: Vec2;
  /** Otočení kresby na papíře kolem kotvy (stupně proti směru hodin); chybí = neotočená (sheet/turn.ts). */
  readonly rotation?: SheetTurn;
  /**
   * Přepis celého titulku jen pro tuto kresbu – text s poli ({Číslo kresby}, {Název pohledu}, {Měřítko});
   * chybí = vzor výkresu (`Sheet.titleTemplate`), jinak výchozí vzor z grafiky listu (šablona).
   */
  readonly title?: string;
  /** Poloha titulku vůči rámečku kresby (tah titulku); chybí = pod kresbou u levého okraje. */
  readonly titlePos?: TitlePos;
  /** Titulek pod kresbou (① NÁZEV 1:50); chybí = ano. */
  readonly showTitle?: boolean;
  /**
   * Ořez kresby na výkrese (mm pohledu, připomínka k V2): úchopy rámečku kresby; chybí = celý pohled (výřez
   * uloženého pohledu, jinak obálka kresby). Stejně pro všechny druhy kreseb.
   */
  readonly crop?: { readonly min: Vec2; readonly max: Vec2 };
}

/**
 * Poloha titulku kresby: bod čáry titulku vůči levému dolnímu rohu rámečku kresby (mm papíru) a zarovnání
 * textu k tomu bodu (vlevo = od bodu doprava, na střed = bod je střed titulku). Jede s kresbou.
 */
export interface TitlePos {
  readonly x: number;
  readonly y: number;
  readonly align: 'left' | 'center';
}

/** Údaje výkresu (3.5): chybí = výchozí hodnota z informací o projektu. */
export interface SheetData {
  readonly drawnBy?: string;
  readonly checkedBy?: string;
  readonly issueDate?: string;
  readonly revision?: string;
  readonly status?: string;
}
export const SHEET_DATA_KEYS = ['drawnBy', 'checkedBy', 'issueDate', 'revision', 'status'] as const;

/** Formát z tabulky `formats.ts`, nebo vlastní rozměr (mm). */
export interface SheetFormat {
  readonly key: string;
  readonly landscape: boolean;
  /** Jen u `key: 'custom'`: šířka a výška listu (mm). */
  readonly width?: number;
  readonly height?: number;
}

export interface Sheet {
  readonly id: Id;
  /** Složka (část dokumentace); null = bez složky. */
  readonly folderId: Id | null;
  /** Pořadí ve složce (menší dřív); číslo výkresu se z něj počítá. */
  readonly order: number;
  /** Název; chybí = název první kresby (automatický název 3.4). */
  readonly name?: string;
  /** Ručně přepsané číslo (pak se nepřepočítává); chybí = automatické. */
  readonly number?: string;
  /** Vyřazený z číslování (titulní list); chybí = číslovaný. */
  readonly unnumbered?: boolean;
  readonly format: SheetFormat;
  /** Razítko: vestavěné (`cz`, `cz-studie`) nebo id vlastního razítka projektu (`model.titleBlocks`, V3). */
  readonly titleBlockId: string;
  /** Vzor titulků kreseb tohoto výkresu (text s poli); chybí = výchozí vzor z grafiky listu (šablona). */
  readonly titleTemplate?: string;
  /** Rámeček výkresu (okraje, pero, ořez); chybí = výchozí (formats.ts DEFAULT_FRAME). */
  readonly frame?: SheetFrame;
  readonly data: SheetData;
  readonly drawings: readonly SheetDrawing[];
}

/** Složka výkresů = část dokumentace s předponou čísla (C, D.1.1, Atypy…; 3.4). */
export interface SheetFolder {
  readonly id: Id;
  readonly name: string;
  /** Předpona čísla výkresu (D.1.1); prázdná = jen pořadí. */
  readonly prefix: string;
  /** Oddělovač předpony a pořadí (výchozí „.“). */
  readonly separator: string;
  /** Počet číslic pořadí (výchozí 2 → 01). */
  readonly digits: number;
  readonly order: number;
  /** Stupeň dokumentace složky (může se lišit od projektu, Rozhodl Code 7); chybí = z projektu. */
  readonly stage?: string;
}

/** Obdélník v mm (levý dolní roh, šířka, výška). */
export interface MmRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Vlastní razítko projektu (návrh 3.6, V3): rozměr a obdélník loga kanceláře; čáry, výplně a texty s poli jsou
 * 2D kresba s vlastníkem `titleBlock` (mm od levého dolního rohu razítka). Ukotvené do pravého dolního rohu
 * rámečku – jedno razítko pro všechny formáty (Rozhodl Code návrhu 5).
 */
export interface TitleBlock {
  readonly id: Id;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  /** Obdélník loga (logo kanceláře z informací o projektu se do něj vejde); chybí = bez loga. */
  readonly logo?: MmRect;
  /** Posun celého razítka od pravého dolního rohu rámečku (mm; x záporné = doleva); chybí = v rohu. */
  readonly offset?: Vec2;
  /** Pomocné kóty editoru razítka (block-dims.ts); na výkrese ani v tisku nejsou. Chybí = žádné. */
  readonly dims?: Readonly<Record<Id, BlockDim>>;
}

/** Odkaz kóty razítka nebo bloku: bod (úchyt) 2D kresby, okraj razítka, nebo bod vložení bloku (ED2). */
export type BlockDimRef =
  | { readonly kind: 'draft'; readonly draftId: Id; readonly vertex: number }
  | { readonly kind: 'edge'; readonly side: 'left' | 'right' | 'bottom' | 'top' }
  | { readonly kind: 'base' };

/**
 * Pomocná kóta v editoru razítka (pokyn uživatele 2026-12-13, jako kóty v rodině razítka v Revitu): vodorovná
 * měří vzdálenost ve směru x, svislá ve směru y mezi dvěma odkazy; offset = poloha kótovací čáry (y u
 * vodorovné, x u svislé; mm od levého dolního rohu razítka).
 */
export interface BlockDim {
  readonly id: Id;
  readonly orientation: 'horizontal' | 'vertical';
  readonly a: BlockDimRef;
  readonly b: BlockDimRef;
  readonly offset: number;
}

/**
 * Rámeček výkresu (připomínka uživatele 2026-12-13): okraje od kraje listu (mm), pero čáry rámečku (chybí = pero
 * rámečku z grafiky listu) a ořez listu (tenká čára na okraji papíru).
 */
export interface SheetFrame {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly pen?: number;
  /** Čára rámečku se nekreslí (okraje a místo razítka zůstávají). */
  readonly hidden?: boolean;
  readonly trimMarks: boolean;
}
