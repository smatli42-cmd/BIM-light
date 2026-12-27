// Soustava obrázku velké kresby editoru: vlastní soustava skříně (řez: hloubka od čela, výška). Řez, který se dívá
// doprava, má čelo na výkrese vpravo – obrázek je v něm zrcadlově (hloubka se záporným znaménkem). Uložené věci
// (vlastní kóty, kusy na plochách) se nemění, dál je převádí viewMap.
import { editorCutLook, viewMap, type Cabinet, type Model, type Vec2, type ViewMap } from '@bim-light/core';
import type { Rect } from '../cabinet-panel/elevation.ts';
import type { EditorViewKind } from './editor-drawing.ts';

/** Kreslí se pohled zrcadlově? */
export const flipped = (c: Cabinet, kind: EditorViewKind): boolean =>
  kind === 'section' && editorCutLook(c) === 'right';

export const flipPoint = (p: Vec2): Vec2 => ({ x: -p.x, y: p.y });

export const flipRect = <T extends Rect>(r: T): T => ({ ...r, x0: 0 - r.x1, x1: 0 - r.x0 });

/** Převod obrázku na souřadnice kresby pohledu. */
export function picMap(m: Model, c: Cabinet, kind: EditorViewKind): ViewMap {
  const map = viewMap(m, c, kind);
  if (!flipped(c, kind)) return map;
  return { to: (p) => map.to(flipPoint(p)), from: (q) => flipPoint(map.from(q)) };
}
