// Rozmístění opakovaného prvku po dráze (lamely A3d, později obklad stěny v površích – navrh-atyp-a3d kap. 3,
// 10): jako mřížka lehké obvodové stěny v Revitu – pevná rozteč, pevný počet, nebo největší rozteč, se
// zarovnáním začátek / střed / konec. Polohy = středy prvků měřené po dráze od začátku; prvek šířky w leží
// celý mezi `from` a délkou − `to`. Obecné – nezná nábytek ani profil.
import { pointAtLength, type BulgePath } from './bulge-path.ts';
import type { Vec2 } from './vec.ts';

export const SLAT_LAYOUT_KINDS = ['pitch', 'count', 'maxPitch'] as const;
export type SlatLayoutKind = (typeof SLAT_LAYOUT_KINDS)[number];
export const SLAT_JUSTIFY = ['start', 'center', 'end'] as const;
export type SlatJustify = (typeof SLAT_JUSTIFY)[number];

export interface SlatLayout {
  readonly kind: SlatLayoutKind;
  /** Rozteč (pitch, maxPitch, mm) nebo počet (count). */
  readonly value: number;
  readonly justify: SlatJustify;
}

export interface SlatPlacement {
  /** Středy prvků (mm od začátku dráhy). */
  readonly positions: readonly number[];
  /** Skutečná rozteč (osa – osa); 0 = jeden nebo žádný prvek. */
  readonly pitch: number;
  /** Zbytek na začátku a konci (od kraje použitelné délky k hraně prvního / posledního prvku). */
  readonly rest: readonly [number, number];
}

const NONE: SlatPlacement = { positions: [], pitch: 0, rest: [0, 0] };

/** Počet a rozteč podle druhu rozmístění pro použitelnou délku `free` (od hrany první po hranu poslední). */
function countAndPitch(free: number, layout: SlatLayout): { n: number; pitch: number } {
  const v = layout.value;
  if (layout.kind === 'count') {
    const n = Math.max(0, Math.floor(v));
    return { n, pitch: n > 1 ? free / (n - 1) : 0 };
  }
  if (!(v > 0)) return { n: 0, pitch: 0 };
  if (layout.kind === 'maxPitch') {
    const n = Math.ceil(free / v - 1e-9) + 1;
    return { n, pitch: n > 1 ? free / (n - 1) : 0 };
  }
  return { n: Math.floor(free / v + 1e-9) + 1, pitch: v };
}

/**
 * Polohy prvků šířky `width` na délce `length` (zbytek `from` na začátku a `to` na konci se nepoužije).
 * Pevný počet a největší rozteč vyplní délku od kraje ke kraji; pevná rozteč nechá zbytek podle zarovnání.
 */
export function slatPositions(
  length: number,
  width: number,
  layout: SlatLayout,
  from = 0,
  to = 0,
): SlatPlacement {
  const usable = length - from - to;
  if (usable < width - 1e-9) return NONE;
  const free = usable - width;
  const { n, pitch } = countAndPitch(free, layout);
  if (n < 1) return NONE;
  const span = (n - 1) * pitch;
  const left = free - span;
  const shift =
    layout.kind !== 'pitch' ? 0 : layout.justify === 'start' ? 0 : layout.justify === 'end' ? left : left / 2;
  const first = from + shift + width / 2;
  const positions = Array.from({ length: n }, (_, i) => first + i * pitch);
  return { positions, pitch: n > 1 ? pitch : 0, rest: [shift, Math.max(0, left - shift)] };
}

/** Bod a tečna každého prvku na dráze. */
export function slatFrames(
  path: BulgePath,
  positions: readonly number[],
): { p: Vec2; t: Vec2; seg: number }[] {
  return positions.map((s) => pointAtLength(path, s));
}
