// Napsané číslo, které délkou, úhlem nebo počtem být nemůže („0“, „−500“, „12,“): Enter by jinak vzal míru podle
// myši, i když u kurzoru stojí něco jiného (fronta 51-2, 51-2a). Napsané číslo má vždy přednost (katalog-kresleni 2.5).
import { parseNumber } from '@bim-light/core';
import type { Session } from './session.ts';

/** Co smí být v poli: kladné číslo, cokoli kromě nuly, jakékoli číslo, nebo nejmenší dovolená hodnota. */
export type NumberRule = 'positive' | 'nonzero' | 'any' | number;

export interface TypedField {
  /** Popisek pole, jak ho vidí uživatel u kurzoru (Délka, Poloměr, Počet). */
  readonly name: string;
  readonly rule: NumberRule;
}

/** Co s číslem je; null = platí. */
function wrong(v: number, rule: NumberRule): string | null {
  if (!Number.isFinite(v)) return 'opravte číslo';
  if (typeof rule === 'number')
    return v >= rule ? null : rule ? `napište nejméně ${rule}` : 'napište nulu nebo kladné číslo';
  if (rule === 'positive') return v > 0 ? null : 'napište číslo větší než nula';
  return rule === 'nonzero' && v === 0 ? 'napište číslo jiné než nula' : null;
}

/** Neplatné číslo v prvním nebo druhém poli: řekne proč a nechá ho rozepsané. Vrací true, když číslo odmítl. */
export function refuseFields(s: Pick<Session, 'typed' | 'toast'>, fields: readonly TypedField[]): boolean {
  return [s.typed.len, s.typed.ang].some((text, i) => {
    const f = fields[i];
    const why = f && text !== '' ? wrong(parseNumber(text), f.rule) : null;
    if (f && why) s.toast(`${f.name} „${text}“ nejde použít: ${why}, nebo ho smažte (Backspace).`, 'bad');
    return why !== null;
  });
}

interface Check {
  /** Jak se prvnímu číslu říká v nástroji. */
  readonly name?: string;
  /** Nula a záporné číslo dávají smysl (posun proti směru čáry). */
  readonly signed?: boolean;
}

/** Délka a úhel kreslicího nástroje. */
export const refuseTyped = (
  s: Pick<Session, 'typed' | 'toast'>,
  { name = 'Délka', signed }: Check = {},
): boolean =>
  refuseFields(s, [
    { name, rule: signed ? 'any' : 'positive' },
    { name: 'Úhel', rule: 'any' },
  ]);

/** Šířka a hloubka obdélníku. */
export const refuseRect = (s: Pick<Session, 'typed' | 'toast'>): boolean =>
  refuseFields(s, [
    { name: 'Šířka', rule: 'positive' },
    { name: 'Hloubka', rule: 'positive' },
  ]);
