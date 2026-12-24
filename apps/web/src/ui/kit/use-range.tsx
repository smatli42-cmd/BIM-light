// Číslo mimo povolený rozsah pole nevezme a vrátí platnou hodnotu; tahle poznámka u pole řekne, co je povolené
// (revize 2026-12-24, 37). Zmizí s dalším psaním do pole.
import { useState } from 'preact/hooks';

const cs = (n: number) => String(n).replace('.', ',');

/** „0,5 až 10 mm“, bez horní meze „nejméně 0 m²“. */
export const rangeText = (min: number, max: number, unit: string) =>
  `${Number.isFinite(max) ? `${cs(min)} až ${cs(max)}` : `nejméně ${cs(min)}`}${unit && ` ${unit}`}`;

export function useRange(min: number, max: number, unit = '') {
  const [bad, setBad] = useState(false);
  return {
    /** Je hodnota v rozsahu? Když ne, ukáže poznámku. */
    fits: (v: number) => {
      const ok = v >= min && v <= max;
      setBad(!ok);
      return ok;
    },
    /** Patří na popisek pole (událost input). */
    clear: () => setBad(false),
    note: bad ? (
      <span class="range-note" role="alert" data-testid="range-note">
        Povoleno {rangeText(min, max, unit)}
      </span>
    ) : null,
  };
}
