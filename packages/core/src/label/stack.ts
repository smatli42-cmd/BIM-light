// Řádky popisky pod sebou v mm na papíře (docs/navrh-editor-popisek.md 3.2): společné pro všechny tvary.
import type { Vec2 } from '../geometry/index.ts';
import type { LabelLine } from './compose.ts';
import { composedWidth } from './text-width.ts';

/** Násobky výšky písma: mezera mezi řádky, pod tvarem, nad a pod poličkou, přesah poličky. */
export const K = { leading: 0.7, below: 0.4, aboveShelf: 0.4, underShelf: 0.55, shelfOver: 0.6 } as const;

export interface PlacedLine {
  readonly line: LabelLine;
  readonly x: number;
  readonly y: number;
  /** Výška písma po případném zmenšení (mm na papíře). */
  readonly height: number;
  readonly width: number;
  readonly align: 'left' | 'center' | 'right';
}

export interface PaperShape {
  /** Střed tvaru vůči středu popisky. */
  readonly center: Vec2;
  /** Poloměr kolečka; null = jiný tvar. */
  readonly radius: number | null;
  /** Obrys tvaru; null = polička a jen text. */
  readonly outline: readonly Vec2[] | null;
  /** Polička; null = jiný tvar. */
  readonly shelf: readonly [Vec2, Vec2] | null;
  readonly dividers: readonly (readonly [Vec2, Vec2])[];
  readonly lines: readonly PlacedLine[];
  /** Plochy, které popiska zabírá: tvar (nebo celý text) a řádky pod a vedle. */
  readonly areas: readonly (readonly Vec2[])[];
}

export interface Stack {
  readonly lines: readonly PlacedLine[];
  readonly height: number;
  readonly width: number;
}

/** Řádky pod sebou na střed kolem počátku; `k` = zmenšení písma. */
export function stack(lines: readonly LabelLine[], k = 1): Stack {
  let y = 0;
  const ys = lines.map((l, i) => {
    const prev = lines[i - 1];
    if (prev) y -= ((prev.height + l.height) / 2 + K.leading * Math.max(prev.height, l.height)) * k;
    return y;
  });
  const [first, last] = [lines[0], lines[lines.length - 1]];
  if (!first || !last) return { lines: [], height: 0, width: 0 };
  const top = (first.height * k) / 2;
  const bottom = (ys[ys.length - 1] as number) - (last.height * k) / 2;
  const mid = (top + bottom) / 2;
  const placed = lines.map((line, i): PlacedLine => {
    const height = line.height * k;
    const width = composedWidth(line.text, height);
    return { line, x: 0, y: (ys[i] as number) - mid, height, width, align: 'center' };
  });
  return { lines: placed, height: top - bottom, width: Math.max(...placed.map((p) => p.width)) };
}

export const shifted = (lines: readonly PlacedLine[], dy: number): PlacedLine[] =>
  lines.map((l) => ({ ...l, y: l.y + dy }));

export const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

/** Dělicí čára mezi řádky v tvaru: v půlce mezery za řádkem `after` typu; mimo řádky žádná. */
export function dividerY(lines: readonly PlacedLine[], after: number | null): number | null {
  if (after === null) return null;
  const i = lines.findIndex((l) => l.line.row >= after);
  const [up, down] = [lines[i - 1], lines[i]];
  if (!up || !down) return null;
  return (up.y - up.height / 2 + down.y + down.height / 2) / 2;
}
