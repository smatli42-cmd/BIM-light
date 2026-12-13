// Náhled razítka na listu (V3b, připomínka uživatele 2026-12-13): obrys papíru a rámečku v souřadnicích
// razítka (razítko vpravo dole v rámečku, jen zobrazení editoru). Vodítka a přichycení na papíře dělá
// společná služba (snap/resolve.ts, text-rows.ts).
import type { Vec2 } from '../geometry/index.ts';
import { DEFAULT_FRAME, frameRect, paperSize, type Rect } from './formats.ts';
import type { SheetFormat, SheetFrame } from './types.ts';

/** Náhled razítka na listu: papír a rámeček v souřadnicích razítka (razítko vpravo dole v rámečku). */
export function blockOnSheet(
  format: SheetFormat,
  block: { w: number; h: number },
  fr: SheetFrame = DEFAULT_FRAME,
  offset: Vec2 = { x: 0, y: 0 },
): { paper: Rect; frame: Rect } {
  const s = paperSize(format);
  const f = frameRect(format, fr);
  const o = { x: f.x + f.w - block.w + offset.x, y: f.y + offset.y };
  return {
    paper: { x: -o.x, y: -o.y, w: s.width, h: s.height },
    frame: { x: f.x - o.x, y: f.y - o.y, w: f.w, h: f.h },
  };
}
