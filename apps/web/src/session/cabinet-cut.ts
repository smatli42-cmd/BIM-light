// Rovina svislého řezu v editoru skříně podle schválené makety okna (R7 A): řez,
// který uživatel posunul v půdorysu, platí; jinak jde vybranou přihrádkou, aby ukázal její police (výchozí
// střed skříně často řeže jen příčku). Nic se neukládá – ostatní části editoru dostanou skříň s touto rovinou.
import {
  cabinetBox,
  CUT_LOOK_NAMES,
  editorCutLook,
  laidSpaces,
  type Cabinet,
  type GridPath,
} from '@bim-light/core';
import { pickedSpacesOf } from './cabinet-board.ts';

/**
 * Podíl šířky přihrádky: mimo střed, kde je spára mezi křídly dvířek, a až za středem – řez se dívá doleva, takže
 * ukáže i tyč, háček nebo polici uprostřed přihrádky.
 */
const AT = 0.6;

/** Nadpis řezu i se směrem pohledu: „Řez – pohled doleva“. */
export const cutTitle = (c: Cabinet): string => `Řez – ${CUT_LOOK_NAMES[editorCutLook(c)]}`;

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
    const r = laidSpaces(c).spaces[leaf]?.rect;
    const editorCut = r && Math.round(r.x0 + (r.x1 - r.x0) * AT - cabinetBox(c).x);
    by.set(leaf, (hit = editorCut === undefined ? c : { ...c, editorCut }));
  }
  return hit;
}

/** Skříň, jak ji řeže editor: vybranou přihrádkou, bez výběru první zleva. */
export const cutCabinet = (c: Cabinet): Cabinet => withCut(c, pickedLeaves(c)[0] ?? 0);
