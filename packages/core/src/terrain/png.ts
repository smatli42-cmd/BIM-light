// Čtení PNG z technické mapy bez prohlížeče (základ 9): rozměr a krytí bodů. Podle krytí program pozná prázdný výřez
// a síť pod kurzorem, takže dotaz na údaje o síti odejde, jen když na místě něco nakresleného je.
import { CuzkError } from './cuzk/error.ts';
import { inflate } from './cuzk/inflate.ts';

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
/** Největší obrázek, který služba na jeden dotaz dá (bodů na stranu). */
const MAX_SIDE = 8192;

const u32 = (b: Uint8Array, i: number) =>
  (((b[i] as number) << 24) | ((b[i + 1] as number) << 16) | ((b[i + 2] as number) << 8) | (b[i + 3] as number)) >>> 0; // prettier-ignore

/** Rozměr PNG z hlavičky; jiný soubor null. */
export function pngSize(b: Uint8Array): { w: number; h: number } | null {
  if (b.length < 33 || SIGNATURE.some((v, i) => b[i] !== v)) return null;
  const [w, h] = [u32(b, 16), u32(b, 20)];
  return w && h && w <= MAX_SIDE && h <= MAX_SIDE ? { w, h } : null;
}

interface Chunks {
  readonly data: Uint8Array;
  /** Krytí barev palety. */
  readonly alpha: Uint8Array | null;
}

function chunks(b: Uint8Array): Chunks {
  const parts: Uint8Array[] = [];
  let alpha: Uint8Array | null = null;
  for (let i = 8; i + 12 <= b.length;) {
    const [size, type] = [u32(b, i), String.fromCharCode(...b.subarray(i + 4, i + 8))];
    const body = b.subarray(i + 8, i + 8 + size);
    if (type === 'IDAT') parts.push(body);
    if (type === 'tRNS') alpha = body;
    i += 12 + size;
  }
  const data = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    data.set(p, at);
    at += p.length;
  }
  return { data, alpha };
}

function unpacked(data: Uint8Array, size: number): Uint8Array {
  try {
    return inflate(data, size);
  } catch {
    throw new CuzkError('Obrázek z technické mapy přišel poškozený.');
  }
}

const paeth = (a: number, b: number, c: number) => {
  const p = a + b - c;
  const [x, y, z] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
  return x <= y && x <= z ? a : y <= z ? b : c;
};

/** Zruší filtr řádků PNG na místě; `line` = bajtů na řádek bez značky filtru, `step` = bajtů na bod. */
function unfilter(raw: Uint8Array, line: number, step: number) {
  for (let at = 0, row = 0; at < raw.length; at += line + 1, row++) {
    const kind = raw[at];
    if (!kind) continue;
    for (let i = 1; i <= line; i++) {
      const left = i > step ? (raw[at + i - step] as number) : 0;
      const up = row ? (raw[at + i - line - 1] as number) : 0;
      const corner = row && i > step ? (raw[at + i - line - 1 - step] as number) : 0;
      const guess =
        kind === 1 ? left : kind === 2 ? up : kind === 3 ? (left + up) >> 1 : paeth(left, up, corner);
      raw[at + i] = (raw[at + i] as number) + guess;
    }
  }
}

/** Krytí bodů po řádcích (0 = průhledný bod); druh PNG, který služba neposílá, null. */
export function pngAlpha(b: Uint8Array): { w: number; h: number; alpha: Uint8Array } | null {
  const size = pngSize(b);
  const [depth, color, interlaced] = [b[24] as number, b[25] as number, b[28]];
  if (!size || interlaced || !((color === 6 && depth === 8) || (color === 3 && depth <= 8))) return null;
  const { w, h } = size;
  const bits = color === 6 ? 32 : depth;
  const line = Math.ceil((w * bits) / 8);
  const { data, alpha: palette } = chunks(b);
  // Dva bajty hlavičky zlib vepředu a kontrolní součet vzadu.
  const raw = unpacked(data.subarray(2), (line + 1) * h);
  unfilter(raw, line, Math.max(1, bits / 8));
  const alpha = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0, from = y * (line + 1) + 1; x < w; x++) {
      if (color === 6) alpha[y * w + x] = raw[from + x * 4 + 3] as number;
      else {
        const at = x * depth;
        const shift = 8 - depth - (at & 7);
        const index = ((raw[from + (at >> 3)] as number) >> shift) & ((1 << depth) - 1);
        alpha[y * w + x] = palette?.[index] ?? 255;
      }
    }
  return { w, h, alpha };
}

/** Není na obrázku nic nakresleného? Nečitelný druh PNG se bere jako plný. */
export const blankPng = (b: Uint8Array): boolean => pngAlpha(b)?.alpha.every((a) => a === 0) ?? false;
