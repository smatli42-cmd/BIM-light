// Text kóty podle českých zvyklostí: mm bez jednotky, desetinná čárka (katalog kreslení, část 3).
import { DEFAULT_DIMENSION_FORMAT, type DimensionFormat } from '../style/dimension-settings.ts';
import type { Dimension } from './types.ts';

export function formatLength(mm: number): string {
  const r = Math.round(mm * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1).replace('.', ',');
}

/** Tisíce oddělené mezerou („1970“ → „1 970“); desetinná část beze změny. */
export const groupThousands = (text: string): string =>
  text.replace(/\d+/, (int) => int.replace(/\B(?=(\d{3})+(?!\d))/g, ' '));

/** Kolik mm je jednotka čísla kóty. */
const UNIT_MM = { mm: 1, cm: 10, m: 1000 } as const;

/**
 * Číslo kóty na výkrese podle formátu stylu (nastavení kót): jednotka, desetinná místa, koncové nuly,
 * tisíce oddělené mezerou („2 200“, „12 450“ – vzor uživatele 2026-11-30 a česká praxe ČSN 01 3420).
 * Výchozí formát = mm, nejvýš 1 desetinné místo. Pole pro zadání hodnoty dál používají formatLength.
 */
export function formatDimension(mm: number, f: DimensionFormat = DEFAULT_DIMENSION_FORMAT): string {
  const v = mm / UNIT_MM[f.unit];
  let s = (Math.round(v * 10 ** f.decimals) / 10 ** f.decimals).toFixed(f.decimals);
  if (!f.trailingZeros && s.includes('.')) s = s.replace(/\.?0+$/, '');
  if (s === '-0') s = '0';
  const [int = '', dec] = s.split('.');
  const sign = int.startsWith('-') ? '-' : '';
  const digits = sign ? int.slice(1) : int;
  const grouped = f.thousandsSeparator ? groupThousands(digits) : digits;
  return `${sign}${grouped}${dec !== undefined ? `,${dec}` : ''}`;
}

export function formatAngle(deg: number): string {
  const r = Math.round(deg * 100) / 100;
  return `${String(r).replace('.', ',')}°`;
}

/** Text, který se u kóty zobrazí: přepsaný, nebo skutečná hodnota. */
export function dimensionText(
  d: Dimension,
  value: number,
  f: DimensionFormat = DEFAULT_DIMENSION_FORMAT,
): string {
  if (d.textOverride !== null) return d.textOverride;
  if (d.kind === 'angular') return formatAngle(value);
  if (d.kind === 'length' && d.measure === 'radius') return `R ${formatDimension(value, f)}`;
  if (d.kind === 'length' && d.measure === 'diameter') return `⌀ ${formatDimension(value, f)}`;
  return formatDimension(value, f);
}
