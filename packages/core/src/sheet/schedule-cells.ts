// Společné kusy kresby výkazu na papíře (tabulka i karty): rozměry řádku podle výšky písma, texty a čáry
// z grafiky listu, zalomení textu a rozdělení dlouhého výkazu na pásy.
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Id } from '../ids/index.ts';
import type { ScheduleTable } from '../schedule/compute.ts';
import { wrap } from './legend-drawing.ts';
import type { SheetLook } from './look.ts';

/** Rezerva na širší písmo v prohlížeči (jako text-place.ts). */
export const WIDE_FONT = 1.25;
/** Řádek = výška písma × ROW, odsazení textu od čáry = výška písma × PAD, řádkování zalomeného textu × LINE. */
export const ROW = 2;
export const PAD = 0.6;
export const LINE = 1.5;
/** Odstup obrázku od čar a mezera mezi pásy tabulky a mezi kartami (mm papíru). */
export const PICTURE_PAD = 2;
export const STRIP_GAP = 5;

/** Nadpis sloupce s jednotkou. */
export const head = (c: ScheduleTable['columns'][number]) => (c.unit ? `${c.label} [${c.unit}]` : c.label);

/** Šířka textu s rezervou na širší písmo. */
export const wideWidth = (s: string, h: number) => textWidth(s, h) * WIDE_FONT;

/** Zalomí text na šířku s rezervou na širší písmo. */
export const wrapWide = (s: string, h: number, width: number) => wrap(s, h * (WIDE_FONT / 1.15), width);

export const gridLine = (
  a: readonly [number, number],
  b: readonly [number, number],
  stroke: Stroke,
  id: Id,
): Primitive => ({
  kind: 'line',
  points: [
    { x: a[0], y: a[1] },
    { x: b[0], y: b[1] },
  ],
  closed: false,
  stroke,
  source: { role: 'scheduleGrid', elementId: id },
});

export interface Cell {
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly bold: boolean;
  readonly right: boolean;
  /** Výška písma; chybí = hodnota. */
  readonly h?: number;
}

/** Písmo výkazu se stylem; výkaz bez stylu ho bere z písma výkresu. */
export const lookFont = (look: SheetLook) => ({
  ...(look.font && { font: look.font }),
  ...(look.italic && { italic: true }),
});

export const cellText = (c: Cell, look: SheetLook, id: Id): Primitive => ({
  kind: 'text',
  at: { x: c.x, y: c.y },
  text: c.text,
  heightMm: c.h ?? look.g.valueHeight,
  angle: 0,
  align: c.right ? 'right' : 'left',
  bold: c.bold,
  ...lookFont(look),
  color: look.color,
  source: { role: 'scheduleText', elementId: id },
});

/** Pás = souvislé řádky výkazu (sloupec tabulky, řada karet): první řádek a první, který už do něj nepatří. */
export interface Strip {
  readonly from: number;
  readonly to: number;
}

/**
 * Rozdělí řádky do pásů nejvýš `max` vysokých; řádek se nikdy nedělí a `stay` (záhlaví skupiny) nezůstane
 * v pásu poslední. Bez meze jeden pás.
 */
export function breakRows(
  heights: readonly number[],
  max: number | undefined,
  stay: (k: number) => boolean = () => false,
): Strip[] {
  const out: Strip[] = [];
  let from = 0;
  let used = 0;
  heights.forEach((h, k) => {
    if (max !== undefined && k > from && used + h > max + 1e-6) {
      const cut = k - 1 > from && stay(k - 1) ? k - 1 : k;
      out.push({ from, to: cut });
      used = heights.slice(cut, k).reduce((s, x) => s + x, 0);
      from = cut;
    }
    used += h;
  });
  return [...out, { from, to: heights.length }];
}

/** Pásy, které patří na tento list; chybí = všechny. */
export const ownStrips = (all: readonly Strip[], part: Strip | undefined): readonly Strip[] =>
  part ? all.slice(part.from, part.to) : all;
