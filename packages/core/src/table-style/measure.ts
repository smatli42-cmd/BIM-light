// Šířka textu tabulky v mm papíru. Jádro písmo nezná, a šířky sloupců přitom musí vyjít stejně v okně, na výkrese,
// v PDF i na každém počítači: počítá proto ze šířek znaků Arialu a poměru písma k němu. Písmo výkresu (bez názvu)
// zůstává u hrubého odhadu s rezervou, podle kterého se výkazy kreslily dosud.
import { textWidth } from '../drawing/text-width.ts';
import type { TablePartLook } from './types.ts';

/** Šířky znaků Arialu v tisícinách velikosti písma; znak mimo seznam = `OTHER`. */
const WIDTHS: readonly (readonly [number, string])[] = [
  [191, "'"],
  [222, 'ijl'],
  [278, ' \u00a0!,./:;[]\\Ift|'],
  [333, '()-r`²³¹'],
  [355, '"'],
  [400, '°*'],
  [500, 'Jcksvxyz'],
  [556, '0123456789#$?Labdeghnopqu_–'],
  [584, '+<=>~×±'],
  [611, 'FTZø'],
  [667, '&ABEKPSVXY'],
  [722, 'CDHNRUw'],
  [778, 'GOQØ'],
  [833, 'Mm'],
  [889, '%'],
  [944, 'W'],
  [1015, '@—…'],
];
const OTHER = 722;
const BY_CHAR = new Map(WIDTHS.flatMap(([w, chars]) => [...chars].map((c) => [c, w] as const)));

/** Výška velkých písmen Arialu (podíl velikosti písma): výška textu v tabulce je výška velkých písmen. */
const CAP = 0.716;
/** Šířka písma proti Arialu při stejné výšce velkých písmen; písmo mimo seznam = `UNKNOWN`. */
const FAMILY: Readonly<Record<string, number>> = {
  arial: 1,
  'arial narrow': 0.82,
  calibri: 1.05,
  'segoe ui': 1.05,
  'times new roman': 1.02,
};
const UNKNOWN = 1.15;
const BOLD = 1.08;
/** Rezerva na vyhlazení a zaokrouhlení. */
const SPARE = 1.02;
/** Rezerva odhadu u písma výkresu (dosavadní výpočet výkazu, sheet/schedule-cells.ts). */
const DRAWING_FONT = 1.25;

type Measured = Pick<TablePartLook, 'font' | 'size' | 'bold' | 'upper' | 'spacing'>;

/** Text tak, jak se píše (velká písmena). */
export const shownText = (p: Pick<TablePartLook, 'upper'>, s: string): string =>
  p.upper ? s.toLocaleUpperCase('cs') : s;

/** Šířka textu části tabulky (mm papíru). */
export function tableTextWidth(p: Measured, text: string): number {
  const s = shownText(p, text);
  const gaps = p.spacing * s.length;
  if (p.font === null) return textWidth(s, p.size) * DRAWING_FONT + gaps;
  let sum = 0;
  // Háčky a čárky šířku nemění.
  for (const c of s.normalize('NFD').replace(/\p{M}/gu, '')) sum += BY_CHAR.get(c) ?? OTHER;
  const family = FAMILY[p.font.trim().toLowerCase()] ?? UNKNOWN;
  return (sum / 1000 / CAP) * p.size * family * (p.bold ? BOLD : 1) * SPARE + gaps;
}

/** Slovo delší než buňka se rozdělí po znacích, aby nepřeteklo do sousedního sloupce. */
function pieces(p: Measured, word: string, width: number): string[] {
  const out = [''];
  for (const c of word) {
    const next = (out.at(-1) ?? '') + c;
    if (out.at(-1) && tableTextWidth(p, next) > width) out.push(c);
    else out[out.length - 1] = next;
  }
  return out;
}

/** Jednopísmenné předložky a spojky: na konci řádku ani samy nezůstanou (pravidla české sazby). */
const SHORT = /(^| )[ksvzouai]$/i;

/** Části textu, mezi kterými se smí zalomit: slova, s `glue` i s předložkou před nimi. */
function units(text: string, glue: boolean): string[] {
  const out: string[] = [];
  for (const word of text.split(' ')) {
    const last = out.at(-1);
    if (glue && last !== undefined && SHORT.test(last)) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}

/** Šířka nejdelší části textu, kterou zalomení nerozdělí (mm): užší buňka už slovo rozdělí. */
export const longestWord = (p: Measured, text: string): number =>
  Math.max(0, ...units(text, true).map((u) => tableTextWidth(p, u)));

/** `split` = rozdělí i slovo delší než buňka; `glue` = předložka drží se slovem za sebou (tabulky se stylem). */
export interface WrapOptions {
  readonly split: boolean;
  readonly glue: boolean;
  /** O kolik (mm) smí předložka se slovem přesáhnout do okraje buňky, než by se slovo muselo rozdělit. */
  readonly slack?: number;
}

/** Zalomí text na šířku buňky (mm). */
export function wrapTableText(p: Measured, text: string, width: number, o: WrapOptions): string[] {
  const out: string[] = [];
  for (const word of units(text, o.glue)) {
    const last = out.at(-1);
    const joined = `${last ?? ''} ${word}`;
    if (last !== undefined && tableTextWidth(p, joined) <= width) out[out.length - 1] = joined;
    else if (!o.split || tableTextWidth(p, word) <= width + (word.includes(' ') ? (o.slack ?? 0) : 0))
      out.push(word);
    else out.push(...pieces(p, word, width));
  }
  return out.length ? out : [''];
}
