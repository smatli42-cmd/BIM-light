// Volné místo na výkrese pro novou kresbu (návrh výkresových listů 3.5).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { frameRect, sheetFrame, type Rect } from './formats.ts';
import { drawingRect, overlaps, PLACE_GAP, TITLE_GAP } from './layout.ts';
import { titleRects } from './title.ts';
import { sheetBlockRect } from './title-block.ts';
import type { Sheet } from './types.ts';

/**
 * Volné místo pro novou kresbu (3.5): nad razítkem, zleva doprava a shora dolů, s mezerou od ostatních
 * kreseb i od jejich titulků. Titulek nové kresby širší než ona (`titleWidth`, od levého okraje) potřebuje místo
 * taky; když se s ním nevejde, hledá se jen pro kresbu. Vrátí střed kresby; nevejde-li se nikam, střed rámečku.
 */
export function freeSpot(m: Model, sheet: Sheet, size: Size, titleWidth = 0): Vec2 {
  const frame = frameRect(sheet.format, sheetFrame(sheet));
  const block = sheetBlockRect(m, sheet, frame);
  const taken = [block, ...sheet.drawings.map((d) => drawingRect(m, d)), ...titleRects(m, sheet)];
  const spot = (w: number) => search(frame, taken, { w: w + TITLE_GAP * 2, h: size.h + TITLE_GAP * 3 });
  const at = spot(Math.max(size.w, titleWidth)) ?? spot(size.w);
  if (at) return { x: at.x + TITLE_GAP + size.w / 2, y: at.y + TITLE_GAP * 2.5 + size.h / 2 };
  return { x: frame.x + frame.w / 2, y: frame.y + frame.h / 2 };
}

interface Size {
  readonly w: number;
  readonly h: number;
}

/** Levý dolní roh prvního volného obdélníku velikosti `w` × `h`, nebo null. */
function search(frame: Rect, taken: readonly Rect[], { w, h }: Size): Vec2 | null {
  const step = 5;
  for (let y = frame.y + frame.h - PLACE_GAP - h; y >= frame.y + PLACE_GAP; y -= step)
    for (let x = frame.x + PLACE_GAP; x + w <= frame.x + frame.w - PLACE_GAP; x += step) {
      const r = { x, y, w, h };
      if (!taken.some((t) => overlaps(r, t, PLACE_GAP / 2))) return { x, y };
    }
  return null;
}
