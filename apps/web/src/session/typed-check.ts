// Napsané číslo, které délkou nebo úhlem být nemůže („0“, „−500“, „12,“): Enter by jinak bod položil podle myši, i když
// u kurzoru stojí něco jiného (fronta 51-2). Napsané číslo má vždy přednost (katalog-kresleni 2.5).
import { parseNumber } from '@bim-light/core';
import type { Session } from './session.ts';

interface Check {
  /** Jak se číslu říká v nástroji (ženský rod: Délka, Míra, Vzdálenost). */
  readonly name?: string;
  /** Nula a záporné číslo dávají smysl (posun proti směru čáry). */
  readonly signed?: boolean;
}

/** Enter s neplatným číslem: řekne proč a nic nepoloží. Vrací true, když číslo odmítl. */
export function refuseTyped(
  s: Pick<Session, 'typed' | 'toast'>,
  { name = 'Délka', signed }: Check = {},
): boolean {
  const { len, ang } = s.typed;
  const v = parseNumber(len);
  if (len !== '' && !(signed ? Number.isFinite(v) : v > 0))
    s.toast(
      `${name} „${len}“ nejde použít: ${signed ? 'dopište ji' : 'napište číslo větší než nula'}, nebo ji smažte (Backspace).`,
      'bad',
    );
  else if (ang !== '' && Number.isNaN(parseNumber(ang)))
    s.toast(`Úhel „${ang}“ nejde použít: opravte ho, nebo ho smažte (Backspace).`, 'bad');
  else return false;
  return true;
}
