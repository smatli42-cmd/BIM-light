// Kontrola PNG (atyp A6): podpis, hlavička, rozměr a úplnost souboru včetně kontrolních součtů. Obrázek se nerozkládá –
// to dělá až prohlížeč ve značce obrázku, která nic nespouští.
import { PNG_MAX_SIDE, refuse } from './types.ts';

const SIGN = [137, 80, 78, 71, 13, 10, 26, 10];
const TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc(b: Uint8Array, from: number, to: number): number {
  let c = 0xffffffff;
  for (let i = from; i < to; i++) c = (TABLE[(c ^ (b[i] as number)) & 255] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const u32 = (b: Uint8Array, i: number) =>
  (((b[i] as number) << 24) |
    ((b[i + 1] as number) << 16) |
    ((b[i + 2] as number) << 8) |
    (b[i + 3] as number)) >>>
  0;

const BAD = 'Obrázek PNG je poškozený.';

/** Rozměr obrázku v bodech; soubor, který není celé PNG, = AssetError. */
export function pngSize(b: Uint8Array): { width: number; height: number } {
  if (SIGN.some((v, i) => b[i] !== v)) return refuse('Soubor není obrázek PNG.');
  let size: { width: number; height: number } | null = null;
  let data = false;
  for (let i = 8; i < b.length;) {
    if (i + 12 > b.length) return refuse(BAD);
    const len = u32(b, i);
    const end = i + 12 + len;
    if (end > b.length || u32(b, end - 4) !== crc(b, i + 4, end - 4)) return refuse(BAD);
    const type = String.fromCharCode(...b.subarray(i + 4, i + 8));
    if (!size && (type !== 'IHDR' || len !== 13)) return refuse(BAD);
    // Druhá hlavička by přepsala rozměr, podle kterého se soubor posuzuje.
    if (size && type === 'IHDR') return refuse(BAD);
    if (type === 'IHDR') size = { width: u32(b, i + 8), height: u32(b, i + 12) };
    if (type === 'IDAT') data = true;
    if (type === 'IEND') {
      if (!size?.width || !size.height || !data) return refuse(BAD);
      if (Math.max(size.width, size.height) > PNG_MAX_SIDE)
        return refuse(
          `Obrázek má ${size.width} × ${size.height} bodů, nejvíc smí mít ${PNG_MAX_SIDE}. Zmenšete ho.`,
        );
      return end === b.length ? size : refuse(BAD);
    }
    i = end;
  }
  return refuse(BAD);
}
