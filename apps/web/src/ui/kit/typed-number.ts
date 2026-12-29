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

/** Číslo z pole; NaN = nevzato a důvod už je ohlášený. `positive` = míra, která nesmí být nula ani záporná. */
export function typedNumber(text: string, rule: 'any' | 'positive' = 'any'): number {
  const t = text.trim().replace('−', '-');
  const v = parseNumber(t);
  const why = !t
    ? 'Pole nejde nechat prázdné.'
    : !Number.isFinite(v)
      ? `„${t}“ není číslo.`
      : Math.abs(v) > LARGEST
        ? `„${t}“ je příliš velké číslo.`
        : rule === 'positive' && v <= 0
          ? 'Hodnota musí být větší než 0.'
          : null;
  if (!why) return v;
  refuseNumber(why);
  return Number.NaN;
}

/** Číslo do pole: nejvýš setiny (malá čísla na čtyři místa), ať spočítaná míra nemá patnáct míst. */
export function shownNumber(v: number): string {
  const k = Math.abs(v) < 1 ? 1e4 : 100;
  return numberText(Math.round(v * k) / k);
}
