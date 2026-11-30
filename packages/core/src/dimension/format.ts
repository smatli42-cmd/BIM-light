// Text kóty podle českých zvyklostí: mm bez jednotky, desetinná čárka (katalog kreslení, část 3).
import type { Dimension } from './types.ts';

export function formatLength(mm: number): string {
  const r = Math.round(mm * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1).replace('.', ',');
}

/**
 * Číslo kóty na výkrese: jako formatLength, tisíce oddělené mezerou („2 200“, „12 450“) – vzor uživatele
 * 2026-11-30 a česká praxe (ČSN 01 3420). Pole pro zadání hodnoty dál používají formatLength bez mezer.
 */
export function formatDimension(mm: number): string {
  const [int = '', dec] = formatLength(mm).split(',');
  const sign = int.startsWith('-') ? '-' : '';
  const digits = sign ? int.slice(1) : int;
  const grouped = digits.length > 3 ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : digits;
  return `${sign}${grouped}${dec !== undefined ? `,${dec}` : ''}`;
}

export function formatAngle(deg: number): string {
  const r = Math.round(deg * 100) / 100;
  return `${String(r).replace('.', ',')}°`;
}

/** Text, který se u kóty zobrazí: přepsaný, nebo skutečná hodnota. */
export function dimensionText(d: Dimension, value: number): string {
  if (d.textOverride !== null) return d.textOverride;
  if (d.kind === 'angular') return formatAngle(value);
  if (d.kind === 'length' && d.measure === 'radius') return `R ${formatDimension(value)}`;
  if (d.kind === 'length' && d.measure === 'diameter') return `⌀ ${formatDimension(value)}`;
  return formatDimension(value);
}
