// Rozložení automatických kót na obrazovce (schválená maketa): čáry se šikmými zakončeními v řadách pod a po
// stranách kresby, popisek na čáře; úzká kóta má popisek vedle. Data kót dává jádro (templateDims).
import type { TemplateDim } from '@bim-light/core';
import type { StageMap } from './stage-place.ts';

const [FIRST, ROW, GAP] = [22, 27, 5];

export interface DimLayout {
  readonly dim: TemplateDim;
  /** Pomocné čáry a kótovací čára. */
  readonly ext: string;
  readonly line: string;
  readonly x: number;
  readonly y: number;
  readonly align: 'c' | 'l' | 'r';
}

export interface Frame {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
}

export const dimText = (d: TemplateDim, value: string) =>
  d.kind === 'finding' ? `${value} · má být aspoň ${Math.round(d.required ?? 0)}` : value;

/** Odhad šířky popisku v bodech (písmo 13 bodů). */
const labelWidth = (d: TemplateDim) => (`${d.key ?? ''} ${Math.round(d.value)}`.trim().length + 1) * 7.4 + 12;

const f = (v: number) => Math.round(v * 10) / 10;
const tick = (x: number, y: number) => `M${f(x - 4)} ${f(y + 4)}l8 -8`;

function horizontal(d: TemplateDim, m: StageMap, b: Frame, first: boolean, last: boolean): DimLayout {
  const [x0, x1] = [m.x(d.from), m.x(d.to)];
  const y = d.at === undefined ? b.bottom + FIRST + d.row * ROW : m.y(d.at);
  const e = f(b.bottom + GAP);
  const narrow = x1 - x0 < labelWidth(d) + 10;
  const align = !narrow || (!first && !last) ? 'c' : first ? 'r' : 'l';
  return {
    dim: d,
    ext: d.at === undefined ? `M${f(x0)} ${e}V${f(y + 6)}M${f(x1)} ${e}V${f(y + 6)}` : '',
    line: `M${f(x0 - 5)} ${f(y)}H${f(x1 + 5)}${tick(x0, y)}${tick(x1, y)}`,
    x: align === 'c' ? (x0 + x1) / 2 : align === 'r' ? x0 - 9 : x1 + 9,
    y,
    align,
  };
}

function vertical(d: TemplateDim, m: StageMap, b: Frame): DimLayout {
  const [y0, y1] = [m.y(d.from), m.y(d.to)];
  const right = d.side === 'end';
  const off = FIRST + d.row * ROW;
  const x = d.at === undefined ? (right ? b.right + off : b.left - off) : m.x(d.at);
  const e = f(right ? b.right + GAP : b.left - GAP);
  const to = f(x + (right ? 6 : -6));
  const [top, bottom] = [Math.min(y0, y1), Math.max(y0, y1)];
  return {
    dim: d,
    ext: d.at === undefined ? `M${e} ${f(y0)}H${to}M${e} ${f(y1)}H${to}` : '',
    line: `M${f(x)} ${f(top - 5)}V${f(bottom + 5)}${tick(x, y0)}${tick(x, y1)}`,
    x: right ? x + 9 : x - 9,
    y: (y0 + y1) / 2,
    align: right ? 'l' : 'r',
  };
}

/** Kóty pohledu na obrazovce; úzká krajní kóta řady má popisek vně řady. */
export function layoutDims(dims: readonly TemplateDim[], m: StageMap, b: Frame): DimLayout[] {
  return dims.map((d) => {
    if (d.dir === 'v') return vertical(d, m, b);
    const row = dims.filter((x) => x.dir === 'h' && x.row === d.row && x.at === undefined);
    const first = row.every((x) => x.from >= d.from);
    const last = row.every((x) => x.to <= d.to);
    return horizontal(d, m, b, first && !(last && row.length > 1), last);
  });
}
