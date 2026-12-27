// Rovina svislého řezu v editoru skříně podle schválené makety okna (R7 A): řez,
// který uživatel posunul v půdorysu, platí; jinak jde vybranou přihrádkou, aby ukázal její police (výchozí
// střed skříně často řeže jen příčku). Nic se neukládá – ostatní části editoru dostanou skříň s touto rovinou.
import {
  CUT_LOOK_NAMES,
  editorCutLook,
  editorPlane,
  laidSpaces,
  type Cabinet,
  type GridPath,
} from '@bim-light/core';
import { pickedSpacesOf } from './cabinet-board.ts';
import type { Session } from './session.ts';

/** Nadpis řezu i se směrem pohledu: „Řez – pohled doleva“. */
export const cutTitle = (c: Cabinet): string => `Řez – ${CUT_LOOK_NAMES[editorCutLook(c)]}`;

/** Otočí směr řezu editoru (šipka značky, tlačítko u nadpisu řezu). */
export const flipCut = (s: Session, c: Cabinet) =>
  s.run('cabinet.setEditorCut', { cabinetId: c.id, look: editorCutLook(c) === 'left' ? 'right' : 'left' });

const under = (p: GridPath, path: GridPath) => p.length <= path.length && p.every((v, i) => v === path[i]);

/** Pořadí vybraných přihrádek (výběr dělení = všechny jeho přihrádky). */
export function pickedLeaves(c: Cabinet): readonly number[] {
  const picked = pickedSpacesOf(c.id);
  return laidSpaces(c).spaces.flatMap((x, i) => (picked.some((p) => under(p, x.path)) ? [i] : []));
}

const cache = new WeakMap<Cabinet, Map<number, Cabinet>>();

/** Skříň s rovinou řezu pro přihrádku `leaf` (stejný objekt, dokud se skříň nezmění). */
export function withCut(c: Cabinet, leaf: number): Cabinet {
  if (c.editorCut !== undefined) return c;
  let by = cache.get(c);
  if (!by) cache.set(c, (by = new Map()));
  let hit = by.get(leaf);
  if (!hit) {
    const editorCut = editorPlane(c, leaf);
    by.set(leaf, (hit = editorCut === undefined ? c : { ...c, editorCut }));
  }
  return hit;
}

/** Skříň, jak ji řeže editor: vybranou přihrádkou, bez výběru první zleva. */
export const cutCabinet = (c: Cabinet): Cabinet => withCut(c, pickedLeaves(c)[0] ?? 0);
