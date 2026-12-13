// Náhled razítka na listu (V3b, připomínka uživatele 2026-12-13): obrys papíru a rámečku v souřadnicích
// razítka (razítko vpravo dole v rámečku, jen zobrazení editoru). Vodítka a přichycení na papíře dělá
// společná služba (snap/resolve.ts, text-rows.ts).
import { frameRect, paperSize, type Rect } from './formats.ts';
import type { SheetFormat } from './types.ts';

/** Náhled razítka na listu: papír a rámeček v souřadnicích razítka (razítko vpravo dole v rámečku). */
export function blockOnSheet(
  format: SheetFormat,
  block: { w: number; h: number },
): { paper: Rect; frame: Rect } {
  const s = paperSize(format);
  const f = frameRect(format);
  const o = { x: f.x + f.w - block.w, y: f.y };
  return {
    paper: { x: -o.x, y: -o.y, w: s.width, h: s.height },
    frame: { x: f.x - o.x, y: f.y - o.y, w: f.w, h: f.h },
  };
}
