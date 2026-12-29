// Číslo napsané do pole panelu. Co číslem není („abc“, „10+5“, prázdno), se nezapíše, pole ukáže původní hodnotu
// a hláška řekne proč – ne že se napsané potichu ztratí (kontrola panelu 2026-12-29).
import { numberText, parseNumber } from '@bim-light/core';

/** Víc než 10 km (v mm) ani deset milionů kusů v projektu být nemůže – je to překlep. */
const LARGEST = 1e7;

const notice = { say: (_text: string): void => undefined };

/** Kam hlášku ukázat; nastaví ji aplikace, pole samo projekt nezná. */
export const onNumberRefused = (say: (text: string) => void) => void (notice.say = say);

/** Řekne, proč pole hodnotu nevzalo. */
export const refuseNumber = (why: string) => notice.say(`${why} Zůstala původní hodnota.`);

/** Meze čísla: od – do včetně, `above` = musí být větší než. */
export interface NumberLimits {
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly above?: number | undefined;
  readonly whole?: boolean | undefined;
}
/** `positive` = míra, která nesmí být nula ani záporná. */
export type NumberRule = 'any' | 'positive' | NumberLimits;

const limitsOf = (r: NumberRule): NumberLimits => (r === 'any' ? {} : r === 'positive' ? { above: 0 } : r);

/** Proč číslo nevyhovuje mezím; null = vyhovuje. */
function outside(v: number, r: NumberLimits): string | null {
  if (r.whole && !Number.isInteger(v)) return 'Musí to být celé číslo.';
  if (r.above !== undefined && v <= r.above) return `Hodnota musí být větší než ${numberText(r.above)}.`;
  const low = r.min !== undefined && v < r.min;
  const high = r.max !== undefined && v > r.max;
  if (!low && !high) return null;
  if (r.min !== undefined && r.max !== undefined)
    return `Hodnota musí být od ${numberText(r.min)} do ${numberText(r.max)}.`;
  return `Hodnota musí být ${low ? 'nejméně' : 'nejvýš'} ${numberText((low ? r.min : r.max) as number)}.`;
}

/** Číslo z pole; NaN = nevzato a důvod už je ohlášený. */
export function typedNumber(text: string, rule: NumberRule = 'any'): number {
  const t = text.trim().replace('−', '-');
  const v = parseNumber(t);
  const why = !t
    ? 'Pole nejde nechat prázdné.'
    : !Number.isFinite(v)
      ? `„${t}“ není číslo.`
      : Math.abs(v) > LARGEST
        ? `„${t}“ je příliš velké číslo.`
        : outside(v, limitsOf(rule));
  if (!why) return v;
  refuseNumber(why);
  return Number.NaN;
}

/** Číslo do pole: nejvýš setiny (malá čísla na čtyři místa), ať spočítaná míra nemá patnáct míst. */
export function shownNumber(v: number): string {
  const k = Math.abs(v) < 1 ? 1e4 : 100;
  return numberText(Math.round(v * k) / k);
}
