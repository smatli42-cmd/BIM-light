// Jak velká je tabulka v okně Vzhled výkazu: celá, nejvýš ve skutečné velikosti papíru. Jen když by písmo dlouhého
// výkazu nešlo přečíst, vejde se na šířku a řádky se posouvají. Míry v px, tabulka v mm papíru.
import { PX_PER_PAPER_MM } from '../../render/line-width.ts';

export interface Size {
  readonly w: number;
  readonly h: number;
}
interface Point {
  readonly x: number;
  readonly y: number;
}

/** Papír na ploše: px na mm a levý horní roh. */
export interface PaperPlace {
  readonly k: number;
  readonly left: number;
  readonly top: number;
}
/** Ruční přiblížení: místo papíru a posun plochy. */
export interface ZoomedPlace extends PaperPlace {
  readonly scroll: Point;
}

/** Okraj plochy kolem papíru. */
export const GAP = 16;
/** Menší písmo (px) se už nečte. */
export const READABLE = 7;
/** Velikost písma proti výšce velkých písmen, kterou udává vzhled. */
const EM = 1.4;
const [MIN_ZOOM, MAX_ZOOM] = [0.1, 4];
/** Kolik bodů smí mít kresba, aby ji prohlížeč unesl. */
const MAX_AREA = 20e6;

export const percent = (k: number): number => Math.round((k / PX_PER_PAPER_MM) * 100);

/** Velikost písma vysokého `text` mm na obrazovce (px). */
export const textPx = (k: number, text: number): number => k * text * EM;

function fitScale(box: Size, room: Size, text: number): number {
  const wide = Math.min(PX_PER_PAPER_MM, Math.max(1, room.w - 2 * GAP) / box.w);
  const whole = Math.min(wide, Math.max(1, room.h - 2 * GAP) / box.h);
  return textPx(whole, text) < READABLE ? wide : whole;
}

/** Celá tabulka na ploše; `text` = výška písma řádků (mm). */
export function fitPlace(box: Size, room: Size, text: number): PaperPlace {
  const k = fitScale(box, room, text);
  return { k, left: Math.max(GAP, Math.floor((room.w - box.w * k) / 2)), top: GAP };
}

export const maxScale = (box: Size): number =>
  Math.max(
    PX_PER_PAPER_MM,
    Math.min(MAX_ZOOM * PX_PER_PAPER_MM, Math.sqrt(MAX_AREA / Math.max(1, box.w * box.h))),
  );

export const clampScale = (k: number, box: Size): number =>
  Math.min(maxScale(box), Math.max(MIN_ZOOM * PX_PER_PAPER_MM, k));

/** Přiblížení na `k`, při kterém bod plochy `at` zůstane nad stejným místem tabulky. Kolem papíru je proto volno. */
export function zoomTo(from: PaperPlace, scroll: Point, at: Point, k: number, room: Size): ZoomedPlace {
  const along = (start: number, moved: number, p: number) => ((moved + p - start) / from.k) * k - p;
  return {
    k,
    left: room.w,
    top: room.h,
    scroll: {
      x: room.w + along(from.left, scroll.x, at.x),
      y: room.h + along(from.top, scroll.y, at.y),
    },
  };
}
