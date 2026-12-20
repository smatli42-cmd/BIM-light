// Bod vložení profilu (fronta-nalezu-2 PK2-3): kterým bodem průřezu se profil položí na dráhu. Počátek
// (0, 0) obrysu, střed nebo roh obalového obdélníku, případně vlastní bod.
import { contourBox } from './contour.ts';
import type { Contour } from './types.ts';

export const PROFILE_INSERTS = [
  'origin',
  'center',
  'bottom-left',
  'bottom-center',
  'bottom-right',
  'top-left',
  'top-center',
  'top-right',
] as const;

export type ProfileInsertKey = (typeof PROFILE_INSERTS)[number];
export type ProfileInsert = ProfileInsertKey | { x: number; y: number };

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Bod vložení v soustavě obrysu (mm). */
export function insertPoint(c: Contour, insert: ProfileInsert): { x: number; y: number } {
  if (typeof insert !== 'string') return { x: insert.x, y: insert.y };
  if (insert === 'origin') return { x: 0, y: 0 };
  const b = contourBox(c);
  const [v, h] = insert === 'center' ? ['mid', 'center'] : insert.split('-');
  const y = v === 'bottom' ? b.y0 : v === 'top' ? b.y1 : (b.y0 + b.y1) / 2;
  const x = h === 'left' ? b.x0 : h === 'right' ? b.x1 : (b.x0 + b.x1) / 2;
  return { x: r1(x), y: r1(y) };
}
