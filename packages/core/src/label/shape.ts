// Tvar popisky na papíře: s obrysem (closed-shape.ts), polička a jen text. Souřadnice v mm na papíře kolem
// středu popisky, osa y nahoru; měřítko výkresu přidá layout.ts.
import type { LabelLine } from './compose.ts';
import { closedShape } from './closed-shape.ts';
import { box, dividerY, K, shifted, stack, type PaperShape } from './stack.ts';
import { labelTextHeight, type LabelType } from './types.ts';

export type { PaperShape, PlacedLine } from './stack.ts';

/** Polička: řádky do `lineAfter` (výchozí první) nad čarou, ostatní pod ní. */
function shelfShape(t: LabelType, lines: readonly LabelLine[]): PaperShape {
  const h = labelTextHeight(t);
  const after = t.lineAfter ?? 1;
  const over = stack(lines.filter((l) => l.row < after));
  const under = stack(lines.filter((l) => l.row >= after));
  const top = over.lines.length ? K.aboveShelf * h + over.height : 0;
  const bottom = under.lines.length ? K.underShelf * h + under.height : 0;
  const y = (bottom - top) / 2;
  const half = Math.max(over.width, under.width) / 2 + K.shelfOver * h;
  return {
    center: { x: 0, y },
    radius: null,
    outline: null,
    shelf: [
      { x: -half, y },
      { x: half, y },
    ],
    dividers: [],
    lines: [
      ...shifted(over.lines, y + top - over.height / 2),
      ...shifted(under.lines, y - bottom + under.height / 2),
    ],
    areas: [box(-half, y - bottom, half, y + top)],
  };
}

function textShape(t: LabelType, lines: readonly LabelLine[]): PaperShape {
  const s = stack(lines);
  const half = s.width / 2;
  const y = dividerY(s.lines, t.lineAfter);
  return {
    center: { x: 0, y: 0 },
    radius: null,
    outline: null,
    shelf: null,
    dividers:
      y === null
        ? []
        : [
            [
              { x: -half, y },
              { x: half, y },
            ],
          ],
    lines: s.lines,
    areas: [box(-half, -s.height / 2, half, s.height / 2)],
  };
}

/** Rozvržení popisky na papíře; `left` = řádky vedle tvaru jdou vlevo (prvek je vpravo). */
export function paperShape(t: LabelType, lines: readonly LabelLine[], left = false): PaperShape {
  if (t.shape.kind === 'shelf') return shelfShape(t, lines);
  if (t.shape.kind === 'none') return textShape(t, lines);
  return closedShape(t, lines, left);
}
