// Zápis výšky v metrech (ČSN 01 3420): desetinná čárka, bez jednotky, ±0,000, nad nulou „+“, pod nulou „-“.
// Počet míst, znaménko a zápis nuly jsou volby položky kresby `levelDim.text` (NZ6, rozhodnutí 12).
export interface LevelFormat {
  readonly decimals: number;
  /** Kladná výška: „+2,750“, nebo „2,750“. */
  readonly sign: 'always' | 'never';
  /** Nula: „±0,000“, nebo „0,000“. */
  readonly zero: 'plusMinus' | 'plain';
}

export const LEVEL_FORMAT: LevelFormat = { decimals: 3, sign: 'always', zero: 'plusMinus' };

/** Zaokrouhlená velikost v krocích posledního místa (3 místa = celé mm). */
const steps = (mm: number, decimals: number) => Math.round(Math.abs(Math.round(mm)) / 10 ** (3 - decimals));

const metres = (mm: number, d: number) => (steps(mm, d) / 10 ** d).toFixed(d).replace('.', ',');

/** Relativní kóta k ±0,000: ±0,000 / +2,750 / -0,450. */
export function elevationText(z: number, f: LevelFormat = LEVEL_FORMAT): string {
  const text = metres(z, f.decimals);
  if (steps(z, f.decimals) === 0) return f.zero === 'plusMinus' ? `±${text}` : text;
  if (z < 0) return `-${text}`;
  return f.sign === 'always' ? `+${text}` : text;
}

/** Nadmořská výška v mm nad Bpv: „250,850 m n. m.“ */
export const seaLevelText = (mm: number, f: LevelFormat = LEVEL_FORMAT): string =>
  `${mm < 0 ? '-' : ''}${metres(mm, f.decimals)} m n. m.`;
