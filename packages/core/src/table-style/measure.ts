// Šířka textu tabulky v mm papíru. Jádro písmo nezná, a šířky sloupců přitom musí vyjít stejně v okně, na výkrese,
// v PDF i na každém počítači: počítá proto ze skutečných šířek znaků běžných písem (font-widths.ts). Výkaz bez stylu
// zůstává u hrubého odhadu, podle kterého se kreslil dosud.
import { textWidth } from '../drawing/text-width.ts';
import { DEFAULT_DRAWING_FONT } from '../style/font-name.ts';
import { FONT_WIDTHS, WIDTH_CHARS, WIDTH_UNIT } from './font-widths.ts';
import type { TablePartLook } from './types.ts';

const INDEX = new Map([...WIDTH_CHARS].map((c, i) => [c, i] as const));
/** Písmo mimo seznam: Arial s rezervou. */
const UNKNOWN = 1.15;
/** Rezerva na vyhlazení a zaokrouhlení. */
const SPARE = 1.02;
/** Rezerva hrubého odhadu (sheet/schedule-cells.ts). */
const ROUGH = 1.25;

type Measured = Pick<TablePartLook, 'font' | 'size' | 'bold' | 'italic' | 'upper' | 'spacing'>;

/** Text tak, jak se píše (velká písmena). */
export const shownText = (p: Pick<TablePartLook, 'upper'>, s: string): string =>
  p.upper ? s.toLocaleUpperCase('cs') : s;

type Cuts = (typeof FONT_WIDTHS)[string];

/** Šířka textu jedním písmem v násobcích výšky číslic. */
function widthIn(cuts: Cuts | undefined, p: Measured, text: string): number {
  const row = cuts?.[(p.italic ? 2 : 0) + (p.bold ? 1 : 0)] ?? '';
  const at = (c: string) => {
    const i = INDEX.get(c);
    return i === undefined ? undefined : parseInt(row.slice(2 * i, 2 * i + 2), 36);
  };
  let sum = 0;
  // Znak mimo seznam se počítá bez háčků a čárek, jinak jako široké M.
  for (const c of text.normalize('NFC')) sum += at(c) ?? at(c.normalize('NFD').charAt(0)) ?? at('M') ?? 0;
  return sum / WIDTH_UNIT;
}

/**
 * Šířky textu `own` a `most` (mm papíru). U písma výkresu se liší: kdo má nainstalovaný ISOCPEUR, vidí ho místo
 * přiloženého osifontu a texty má o něco širší. `own` je osifont, `most` širší z obou.
 */
function widths(p: Measured, text: string): { own: number; most: number } {
  const s = shownText(p, text);
  const name = p.font?.trim().toLowerCase() ?? DEFAULT_DRAWING_FONT.toLowerCase();
  const mm = (w: number) => w * p.size * SPARE + p.spacing * s.length;
  if (name === DEFAULT_DRAWING_FONT.toLowerCase()) {
    const own = widthIn(FONT_WIDTHS['osifont'], p, s);
    return { own: mm(own), most: mm(Math.max(own, widthIn(FONT_WIDTHS['isocpeur'], p, s))) };
  }
  const known = FONT_WIDTHS[name];
  const w = mm(known ? widthIn(known, p, s) : widthIn(FONT_WIDTHS['arial'], p, s) * UNKNOWN);
  return { own: w, most: w };
}

/** Šířka textu části tabulky (mm papíru), do které se vejde na každém počítači. */
export const tableTextWidth = (p: Measured, text: string): number => widths(p, text).most;

/** Šířka textu ve výkazu bez stylu: hrubý odhad jako dosud. */
export const plainTextWidth = (p: Measured, text: string): number => textWidth(text, p.size) * ROUGH;

/** Slovo delší než buňka se rozdělí po znacích, aby nepřeteklo do sousedního sloupce. */
function pieces(word: string, fits: (text: string) => boolean): string[] {
  const out = [''];
  for (const c of word) {
    const next = (out.at(-1) ?? '') + c;
    if (out.at(-1) && !fits(next)) out.push(c);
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

export interface WrapOptions {
  /** Rozdělí i slovo delší než buňka. */
  readonly split: boolean;
  /** Výkaz bez stylu se láme podle hrubého odhadu a předložku od slova oddělí, jako dosud. */
  readonly plain?: boolean;
  /**
   * Kolik z okraje buňky (mm) smí text zabrat: předložka se slovem, než by se slovo muselo rozdělit, a širší písmo
   * ISOCPEUR na počítači, který ho má. K čáře text nikdy nedojde.
   */
  readonly slack?: number;
}

/** Vejde se text do šířky? */
function fitting(p: Measured, width: number, o: WrapOptions) {
  if (o.plain) return (text: string) => plainTextWidth(p, text) <= width;
  return (text: string) => {
    const w = widths(p, text);
    return w.own <= width && w.most <= width + (o.slack ?? 0);
  };
}

/** Zalomí text na šířku buňky (mm). */
export function wrapTableText(p: Measured, text: string, width: number, o: WrapOptions): string[] {
  const fits = fitting(p, width, o);
  const pair = (word: string) => word.includes(' ') && tableTextWidth(p, word) <= width + (o.slack ?? 0);
  const out: string[] = [];
  for (const word of units(text, !o.plain)) {
    const last = out.at(-1);
    const joined = `${last ?? ''} ${word}`;
    if (last !== undefined && fits(joined)) out[out.length - 1] = joined;
    else if (!o.split || fits(word) || pair(word)) out.push(word);
    else out.push(...pieces(word, fits));
  }
  return out.length ? out : [''];
}
