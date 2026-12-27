// Výkres kusu nábytku (připomínka uživatele 2026-12-26; vzor Revit Assembly Views): záznam drží kus z modelu –
// skříň, stůl, volný předmět nebo sestavu – a jeho pohledy jsou řezy a pohledy (`Section.piece`), popř. 3D pohled
// s odkazem na záznam. Kus je v modelu jednou; čáry pohledů se počítají v jeho osách (piece-drawing/follow.ts).
import type { Id } from '../ids/index.ts';

/** Část kusu: skříň, předmět nebo deska; `boards` = jen tyto dílce skříně (chybí = celý kus). */
export interface PieceDrawingPart {
  readonly id: Id;
  readonly boards?: readonly string[];
}

export interface PieceDrawing {
  readonly id: Id;
  /** Vlastní název; prázdný = podle kusu („A3 Pult“). */
  readonly name: string;
  /** Skříň / stůl, předmět nebo sestava. */
  readonly targetId: Id;
  /** Výkres části: jen tyto kusy sestavy nebo dílce skříně; chybí = celý kus. */
  readonly parts?: readonly PieceDrawingPart[];
}

/**
 * Strana pohledu: půdorys (pohled shora), čelo, zezadu, zleva, zprava, svislý řez napříč (kolmo na čelo), svislý
 * řez podél čela a vodorovný řez.
 */
export const PIECE_VIEW_SIDES = [
  'top',
  'front',
  'left',
  'right',
  'back',
  'section',
  'sectionLong',
  'sectionPlan',
] as const;
export type PieceViewSide = (typeof PIECE_VIEW_SIDES)[number];

/** Pohledy, které výkres kusu založí bez výběru. */
export const DEFAULT_SIDES: readonly PieceViewSide[] = ['top', 'front', 'left', 'section'];

export const PIECE_VIEW_SIDE_NAMES: Readonly<Record<PieceViewSide, string>> = {
  top: 'půdorys',
  front: 'čelo',
  left: 'bok zleva',
  right: 'bok zprava',
  back: 'zezadu',
  section: 'řez',
  sectionLong: 'podélný řez',
  sectionPlan: 'vodorovný řez',
};

/** Pohledy, které kus proříznou. */
export const isCutSide = (s: PieceViewSide): boolean =>
  s === 'section' || s === 'sectionLong' || s === 'sectionPlan';

/** Směr řezu při pohledu na čelo: svislý doleva / doprava, podélný dozadu / dopředu. */
export type PieceCutLook = 'left' | 'right' | 'back' | 'front';

/** Vazba řezu, pohledu nebo 3D pohledu na výkres kusu. */
export interface PieceRef {
  readonly drawingId: Id;
}

/** Vazba řezu a pohledu: strana a u řezu poloha; čáru dopočítá přepočet po každém příkazu. */
export interface PieceViewRef extends PieceRef {
  readonly side: PieceViewSide;
  /** Poloha řezu od levého okraje kusu / od čela / od spodku (mm); chybí = uprostřed. */
  readonly at?: number;
  /** Kam se řez dívá; chybí = svislý doprava, podélný dozadu. */
  readonly look?: PieceCutLook;
  /** Pohled shora a vodorovný řez: výška roviny nad ±0,000 (dopočítaná). */
  readonly plane?: number;
  /** Pohled přejmenoval uživatel – název už nejde za kusem. */
  readonly named?: boolean;
}
