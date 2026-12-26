// Stůl na míru (atyp A4, navrh-atyp-nabytek-2 kap. 5 A4, STAV-nabytek-atyp A4 Rozhodl Code): atyp druhu
// „stůl“ s vlastním generátorem místo korpusu. Deska = vodorovný dílec role deska stolu (kulatá s obrysem
// kruhu), podnož = profilové dílce z knihovny profilů (A3b) – rám (4 nohy + 4 luby na tupo), 4 nohy, nebo
// centrální noha s patkou z plechu. Vygenerované dílce nesou klíč `table:…`; ručně upravený (zamčený) dílec
// přestavba nechá, jak je (základ 16). Lokální soustava jako u skříně: x šířka, y hloubka od čela, z nahoru.
import type { Id } from '../ids/index.ts';
import type { Contour } from '../profile/types.ts';
import type { Board, Cabinet } from './types.ts';

export const TABLE_SHAPES = ['rect', 'round'] as const;
export type TableShape = (typeof TABLE_SHAPES)[number];
export const TABLE_BASES = ['frame', 'legs', 'pedestal', 'custom'] as const;
export type TableBase = (typeof TABLE_BASES)[number];
export const TABLE_BASE_NAMES: Readonly<Record<TableBase, string>> = {
  frame: 'rám z profilu (4 nohy a luby)',
  legs: '4 nohy',
  pedestal: 'centrální noha s patkou',
  custom: 'vlastní podnož',
};

/** Poloha napříč deskou: od kraje (`d` = mezera ke kraji desky, chybí = v řadě s automatickými), nebo od osy desky. */
export interface BarAt {
  readonly side: 'low' | 'mid' | 'high';
  readonly d?: number;
}

/**
 * Noha nebo lub upravený jinak než ostatní, nebo přidaný. Poloha se váže ke kraji nebo ose desky, proto vydrží
 * změnu rozměrů. Klíč `leg:fl` (roh), `leg:a1` (přidaná), `rail:front`, `rail:a1`.
 */
export interface TableBar {
  readonly key: string;
  readonly x?: BarAt;
  readonly y?: BarAt;
  readonly profileId?: Id;
  /** Natočení profilu (°). */
  readonly roll?: number;
  /** Sklon (°), šířka paty (mm) a tvar nohy z AI; `typeId` null = noha z profilu, i když ostatní mají tvar z AI. */
  readonly tilt?: number;
  readonly tip?: number;
  readonly typeId?: Id | null;
}

export interface TableParams {
  readonly shape: TableShape;
  readonly base: TableBase;
  /** Šířka desky (kulatý stůl: průměr). */
  readonly width: number;
  /** Hloubka desky (kulatý stůl: průměr – rovná se šířce). */
  readonly depth: number;
  /** Horní líc desky nad spodkem stolu (podlahou). */
  readonly height: number;
  /** Profil nohou, lubů a sloupu z knihovny projektu; vlastní podnož ho nemá. */
  readonly profileId?: Id;
  /** Vlastní podnož (`base` custom): typ předmětu ze šablony podnože stolu (custom-base.ts). */
  readonly baseTypeId?: Id;
  /** Počet stejných vlastních podnoží; chybí = 1. */
  readonly baseCount?: 1 | 2;
  /** Odsazení vnějšího líce nohou od konců desky (kratší strany, mm); chybí = 50. */
  readonly inset?: number;
  /** Odsazení nohou od boků desky (delší strany, mm); chybí = jako od konců. */
  readonly insetSide?: number;
  /** Natočení profilu všech nohou (°); chybí = 0. */
  readonly legRoll?: number;
  /** Sklon nohou od svislé (°): pata stojí na místě, vršek se nakloní ke středu stolu; chybí = svislé. */
  readonly legTilt?: number;
  /** Šířka nohy u podlahy (mm, delší strana průřezu) – kuželová noha; chybí = stejná jako nahoře. */
  readonly legTip?: number;
  /** Tvar nohou ze šablony nohy nábytku (AI); profil pak platí jen pro luby. */
  readonly legTypeId?: Id;
  /** Profil lubů, je-li jiný než profil nohou. */
  readonly railProfileId?: Id;
  /** Natočení profilu lubů (°); chybí = delší stranou na výšku. */
  readonly railRoll?: number;
  /** Nohy a luby upravené zvlášť a přidané. */
  readonly bars?: readonly TableBar[];
  /** Průměr patky centrální nohy (mm); chybí = podle desky. */
  readonly foot?: number;
}

/** Profily, na které stůl odkazuje. */
export const tableProfiles = (t: TableParams | undefined): readonly (Id | undefined)[] =>
  t ? [t.profileId, t.railProfileId, ...(t.bars ?? []).map((b) => b.profileId)] : [];

export const TABLE_INSET = 50;
export const insetSideOf = (p: TableParams): number => p.insetSide ?? p.inset ?? TABLE_INSET;
export const TABLE_GEN = 'table:';
export const TABLE_TOP = 'table:top';
export const isTableGen = (gen?: string): boolean => !!gen?.startsWith(TABLE_GEN);
export const isTable = (c: Pick<Cabinet, 'kind' | 'table'>): boolean => c.kind === 'table' && !!c.table;
/** Deska stolu (dílec `table:top`). */
export const tableTop = (c: Pick<Cabinet, 'boards'>): Board | undefined =>
  c.boards.find((b) => b.gen === TABLE_TOP);

/** Průměr patky: zadaný, jinak 55 % menšího rozměru desky po 10 mm v mezích 400–800. */
export const footOf = (p: TableParams): number =>
  p.foot ?? Math.min(800, Math.max(400, Math.round((0.55 * Math.min(p.width, p.depth)) / 10) * 10));

/** Kruh vepsaný do obdélníku `d` × `d` (obrys dílce od rohu, dva půlkruhy proti směru hodin). */
export const circleContour = (d: number): Contour => ({
  points: [
    { x: 0, y: d / 2 },
    { x: d, y: d / 2 },
  ],
  bulges: [1, 1],
});

/** Stůl s obrysem desky (zaoblená, oválná, vlastní tvar); kruh a obdélník obrys nemají. */
export type ShapedTable = TableParams & { readonly outline?: Contour | undefined };
