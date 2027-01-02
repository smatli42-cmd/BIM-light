// Texty pod tabulkou výkazu na výkrese (zdroje, upozornění): zalomené na šířku tabulky, s bílým podkladem pod celou
// tabulkou, aby šly přečíst i nad kresbou.
import type { Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import { MASK_COLOR, SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { wrap } from './legend-drawing.ts';
import type { SheetLook } from './look.ts';
import { lookFont } from './schedule-cells.ts';

/** Poznámky pod čarou `top` přes šířku `width` (mm na papíře). */
export function drawNotes(
  notes: readonly string[],
  width: number,
  top: number,
  look: SheetLook,
  id: Id,
): { mask: Primitive; texts: Primitive[]; height: number } {
  const h = look.g.valueHeight;
  const step = h * 1.7;
  const lines = notes.flatMap((t) => wrap(t, h, width));
  const bottom = top - step * (lines.length + 0.5);
  const texts = lines.map((text, i): Primitive => ({
    kind: 'text',
    at: { x: 0, y: top - step * (i + 1) },
    text,
    heightMm: h,
    angle: 0,
    align: 'left',
    ...lookFont(look),
    color: look.color,
    source: { role: 'scheduleNote', elementId: id },
  }));
  const polygon = [
    { x: 0, y: bottom },
    { x: width, y: bottom },
    { x: width, y: 0 },
    { x: 0, y: 0 },
  ];
  return {
    mask: { kind: 'fill', polygon, color: MASK_COLOR, transparency: 0, source: { role: SYMBOL_MASK_ROLE, elementId: id } },
    texts,
    height: top - bottom,
  };
} // prettier-ignore
