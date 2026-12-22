// Popiska prvku na výkrese: rozvržení na papíře (shape.ts) převedené měřítkem do souřadnic výkresu, plochy
// pro výběr a odkazová čára. Jedno místo pro kresbu, zásah myší, dotaz pro AI i náhled v Editoru typů.
import type { Vec2 } from '../geometry/index.ts';
import type { LabelLine } from './compose.ts';
import { labelLeader, labelOutside, outlinePoint, type Leader, type PieceOutline } from './leader.ts';
import { paperShape, type PaperShape } from './shape.ts';
import type { LabelType } from './types.ts';

export interface LabelInput {
  readonly type: LabelType;
  readonly lines: readonly LabelLine[];
  /** Střed popisky. */
  readonly at: Vec2;
  /** Obrys prvku na výkrese; null = prvek tu není. */
  readonly piece: PieceOutline | null;
  /** Volba čáry u kusu: true = automaticky, false = nikdy; chybí = podle typu. */
  readonly leader?: boolean | undefined;
  /** Natočení popisky kolem středu (radiány, podél otvoru dveří); chybí = vodorovně. */
  readonly angle?: number;
}

export interface LabelText {
  readonly at: Vec2;
  readonly text: string;
  readonly align: 'left' | 'center' | 'right';
  /** Výška písma v mm na papíře. */
  readonly height: number;
  readonly bold: boolean;
  /** Směr čtení (radiány). */
  readonly angle: number;
  /** Pořadí řádku v typu. */
  readonly row: number;
}

export interface LabelLayout {
  readonly center: Vec2;
  /** Poloměr kolečka v mm výkresu; null = jiný tvar. */
  readonly radius: number | null;
  readonly outline: readonly Vec2[] | null;
  /** Polička a dělicí čáry. */
  readonly rules: readonly (readonly [Vec2, Vec2])[];
  readonly texts: readonly LabelText[];
  readonly areas: readonly (readonly Vec2[])[];
  /** Celá popiska je mimo obrys prvku. */
  readonly outside: boolean;
  readonly leader: Leader | null;
}

/** Smí se u popisky kreslit odkazová čára? */
export const leaderOn = (type: LabelType, own: boolean | undefined): boolean =>
  own ?? type.leader.show === 'auto';

/** Řádky vedle tvaru jdou vpravo; vlevo, jen když by přes ně vpravo vedla odkazová čára. */
function besideLeft(i: LabelInput, s: PaperShape, place: (p: Vec2) => Vec2): boolean {
  const { piece, at, lines, type } = i;
  const shape = s.areas[0];
  if (!piece || !shape || !lines.some((l) => l.place === 'beside') || !leaderOn(type, i.leader)) return false;
  return labelOutside([shape.map(place)], piece) && outlinePoint(at, piece).x > at.x + 1;
}

export function layoutLabel(i: LabelInput, scale: number): LabelLayout {
  const { type, lines, at, piece, angle = 0 } = i;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const place = (p: Vec2): Vec2 => ({
    x: at.x + (p.x * cos - p.y * sin) * scale,
    y: at.y + (p.x * sin + p.y * cos) * scale,
  });
  const right = paperShape(type, lines);
  const s = besideLeft(i, right, place) ? paperShape(type, lines, true) : right;
  const segment = ([a, b]: readonly [Vec2, Vec2]): [Vec2, Vec2] => [place(a), place(b)];
  const areas = s.areas.map((a) => a.map(place));
  const outside = labelOutside(areas, piece);
  return {
    center: place(s.center),
    radius: s.radius === null ? null : s.radius * scale,
    outline: s.outline && s.outline.map(place),
    rules: [...(s.shelf ? [segment(s.shelf)] : []), ...s.dividers.map(segment)],
    texts: s.lines.map((l) => ({
      at: place(l),
      text: l.line.text,
      align: l.align,
      height: l.height,
      bold: l.line.bold,
      angle,
      row: l.line.row,
    })),
    areas,
    outside,
    leader: piece && outside && leaderOn(type, i.leader) ? labelLeader(type, s, piece, place, scale) : null,
  };
}
