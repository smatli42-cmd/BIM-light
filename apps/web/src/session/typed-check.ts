// Napsané číslo, které délkou, úhlem nebo počtem být nemůže („0“, „−500“, „12,“): Enter by jinak vzal míru podle
// myši, i když u kurzoru stojí něco jiného (fronta 51-2, 51-2a). Napsané číslo má vždy přednost (katalog-kresleni 2.5).
import { parseNumber } from '@bim-light/core';
import type { Session } from './session.ts';

/** Co smí být v poli: kladné číslo, cokoli kromě nuly, jakékoli číslo, nebo nejmenší dovolená hodnota (i s největší). */
export type NumberRule =
  'positive' | 'nonzero' | 'any' | number | { readonly min: number; readonly max: number };

export interface TypedField {
  /** Popisek pole, jak ho vidí uživatel u kurzoru (Délka, Poloměr, Počet). */
  readonly name: string;
  readonly rule: NumberRule;
}

/** Víc než 10 km (v mm) ani deset milionů kusů v projektu být nemůže – je to překlep. */
export const LARGEST = 1e7;

/** Co s číslem je; null = platí. */
function wrong(v: number, rule: NumberRule): string | null {
  if (!Number.isFinite(v)) return 'opravte číslo';
  if (typeof rule === 'object') return v > rule.max ? `napište nejvýš ${rule.max}` : wrong(v, rule.min);
  if (Math.abs(v) > LARGEST) return 'příliš velké číslo, opravte ho';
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

/** Délka a úhel od posledního bodu. */
export const LENGTH_ANGLE: readonly TypedField[] = [
  { name: 'Délka', rule: 'positive' },
  { name: 'Úhel', rule: 'any' },
];

/** Šířka a hloubka obdélníku. */
export const WIDTH_DEPTH: readonly TypedField[] = [
  { name: 'Šířka', rule: 'positive' },
  { name: 'Hloubka', rule: 'positive' },
];
