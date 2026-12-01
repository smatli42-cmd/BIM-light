// Přizpůsobení vzoru délce čáry (ISO 128-20 kap. 4: čára začíná a končí čárkou; Archicad Scale
// Independent: „čárky mění velikost a počet, aby čára vypadala vždy stejně“). Vše v mm na papíře.
import { lineTypeDef } from './library.ts';

/** O kolik se smí vzor natáhnout nebo zkrátit, aby čára končila čárkou. */
const MIN_STRETCH = 0.5;

/**
 * Vzor pro čáru délky `lengthMm` (mm na papíře): celý počet opakování + závěrečná čárka, prvky
 * natažené nebo zkrácené stejným poměrem. Čára kratší než polovina „čárka + vzor“ se kreslí plná
 * (ISO 128-20: krátké osy plnou tenkou čarou). Plná = [].
 */
export function fitPattern(pattern: readonly number[], lengthMm: number): number[] {
  const period = pattern.reduce((a, b) => a + b, 0);
  const first = pattern[0] ?? 0;
  if (!pattern.length || period <= 0 || !(lengthMm > 0)) return [];
  let n = Math.round((lengthMm - first) / period);
  if (n < 1) {
    if (lengthMm < (first + period) * MIN_STRETCH) return [];
    n = 1;
  }
  const k = lengthMm / (n * period + first);
  return pattern.map((v) => v * k);
}

/** Pole čárek a mezer (mm na papíře) pro typ čáry a délku čáry na papíře. */
export function lineDashMm(lineType: string, lengthMm: number): number[] {
  return fitPattern(lineTypeDef(lineType).pattern, lengthMm);
}

/** Délka vzoru (mm na papíře); 0 = plná. */
export function patternLength(lineType: string): number {
  return lineTypeDef(lineType).pattern.reduce((a, b) => a + b, 0);
}
