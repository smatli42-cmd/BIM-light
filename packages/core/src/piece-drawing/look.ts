// Směr pohledu řezů výkresu kusu (připomínka uživatele 2026-12-27: „nevím, kam směřuje“): svislý řez se dívá doleva nebo
// doprava, podélný dozadu nebo dopředu (při pohledu na čelo), vodorovný vždy dolů jako půdorys. Nový výkres skříně
// převezme polohu a směr řezu z editoru nábytku.
import { editorCutLook, editorPlane } from '../cabinet/editor-cut.ts';
import { cabinetBox, cabinetFrame, toPlan } from '../cabinet/frame.ts';
import type { Model } from '../model/types.ts';
import { toAxes } from './axes.ts';
import { cutReach, type PiecePlace } from './lines.ts';
import type { PieceCutLook, PieceDrawing, PieceViewRef, PieceViewSide } from './types.ts';

export const PIECE_LOOK_NAMES: Readonly<Record<PieceCutLook | 'down', string>> = {
  left: 'pohled doleva',
  right: 'pohled doprava',
  back: 'pohled dozadu',
  front: 'pohled dopředu',
  down: 'pohled dolů',
};

/** Směry, které řez smí mít; první je výchozí. Prázdné = směr je daný. */
export const looksOf = (side: PieceViewSide): readonly PieceCutLook[] =>
  side === 'section' ? ['right', 'left'] : side === 'sectionLong' ? ['back', 'front'] : [];

/** Kam se řez dívá; vodorovný dolů. */
export const pieceLook = (p: Pick<PieceViewRef, 'side' | 'look'>): PieceCutLook | 'down' =>
  p.look ?? looksOf(p.side)[0] ?? 'down';

/** Opačný směr; null = řez otočit nejde. */
export const otherLook = (p: Pick<PieceViewRef, 'side' | 'look'>): PieceCutLook | null =>
  looksOf(p.side).find((x) => x !== pieceLook(p)) ?? null;

/** Poloha a směr prvního svislého řezu nového výkresu: tam, kde ho má skříň v editoru nábytku. */
export function cutFromEditor(
  m: Model,
  d: PieceDrawing,
  p: PiecePlace,
): { readonly at?: number; readonly look?: PieceCutLook } {
  const c = m.cabinets?.[d.targetId];
  if (!c) return {};
  const look = editorCutLook(c);
  const plane = c.editorCut ?? editorPlane(c);
  if (plane === undefined) return { look };
  const x = toAxes(p.axes, toPlan(cabinetFrame(m, c), cabinetBox(c).x + plane, 0)).x - p.box.x0;
  const at = Math.round(x * 10) / 10;
  return at > 0 && at < cutReach(p.box, 'section') ? { at, look } : { look };
}
