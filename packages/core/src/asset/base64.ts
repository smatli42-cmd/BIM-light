// Base64 a UTF-8 bez prohlížeče (jádro nemá DOM, základ 9).
import { fromBase64 as decoded } from '../terrain/base64.ts';

export { toBase64 } from '../terrain/base64.ts';

/** Bajty z base64 i s konci řádků; null = není to base64. */
export const fromBase64 = (text: string): Uint8Array | null => decoded(text.replace(/\s+/g, ''));

/** Text UTF-8; null = bajty nejsou text. */
export function utf8(b: Uint8Array): string | null {
  let out = '';
  for (let i = b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf ? 3 : 0; i < b.length;) {
    const a = b[i] as number;
    const n =
      a < 0x80 ? 0 : a >= 0xc2 && a < 0xe0 ? 1 : a >= 0xe0 && a < 0xf0 ? 2 : a >= 0xf0 && a < 0xf5 ? 3 : -1;
    if (n < 0) return null;
    let v = n ? a & (0x3f >> n) : a;
    for (let k = 1; k <= n; k++) {
      const c = b[i + k];
      if (c === undefined || (c & 0xc0) !== 0x80) return null;
      v = (v << 6) | (c & 0x3f);
    }
    if (v > 0x10ffff || (v >= 0xd800 && v < 0xe000)) return null;
    out += String.fromCodePoint(v);
    i += n + 1;
  }
  return out;
}

export function toUtf8(text: string): Uint8Array {
  const out: number[] = [];
  for (const ch of text) {
    const c = ch.codePointAt(0) as number;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}
