// Volné místo na výkrese pro novou kresbu (návrh výkresových listů 3.5).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { frameRect, sheetFrame } from './formats.ts';
import { drawingRect, overlaps, PLACE_GAP, TITLE_GAP } from './layout.ts';
import { titleRects } from './title.ts';
import { sheetBlockRect } from './title-block.ts';
import type { Sheet } from './types.ts';

/**
 * Volné místo pro novou kresbu (3.5): nad razítkem, zleva doprava a shora dolů, s mezerou od ostatních
 * kreseb i od jejich titulků. Vrátí střed; když se nikam nevejde, střed rámečku.
 */
export function freeSpot(m: Model, sheet: Sheet, size: { w: number; h: number }): Vec2 {
  const frame = frameRect(sheet.format, sheetFrame(sheet));
  const block = sheetBlockRect(m, sheet, frame);
  const taken = [block, ...sheet.drawings.map((d) => drawingRect(m, d)), ...titleRects(m, sheet)];
  const w = size.w + TITLE_GAP * 2;
  const h = size.h + TITLE_GAP * 3;
  const step = 5;
  for (let y = frame.y + frame.h - PLACE_GAP - h; y >= frame.y + PLACE_GAP; y -= step)
    for (let x = frame.x + PLACE_GAP; x + w <= frame.x + frame.w - PLACE_GAP; x += step) {
      const r = { x, y, w, h };
      if (!taken.some((t) => overlaps(r, t, PLACE_GAP / 2)))
        return { x: x + w / 2, y: y + h / 2 + TITLE_GAP };
    }
  return { x: frame.x + frame.w / 2, y: frame.y + frame.h / 2 };
}
