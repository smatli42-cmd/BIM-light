// Pomocníci testů grafických souborů: malé platné PNG a vymyšlené logo.
import { toBase64 } from './base64.ts';

const be = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];

function crc32(b: readonly number[]): number {
  let c = 0xffffffff;
  for (const v of b) {
    c ^= v;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function pngChunk(type: string, data: readonly number[]): number[] {
  const body = [...type].map((c) => c.charCodeAt(0)).concat(data);
  return [...be(data.length), ...body, ...be(crc32(body))];
}

/** Jednobarevné PNG w × h (RGB, deflate bez komprese). */
export function pngBytes(
  w: number,
  h: number,
  rgb: readonly [number, number, number] = [200, 40, 40],
): number[] {
  const raw = Array.from({ length: h }, () => [0, ...Array.from({ length: w }, () => rgb).flat()]).flat();
  let [a, b] = [1, 0];
  for (const v of raw) [a, b] = [(a + v) % 65521, (b + a + v) % 65521];
  const n = raw.length;
  const z = [
    0x78,
    1,
    1,
    n & 255,
    n >> 8,
    ~n & 255,
    (~n >> 8) & 255,
    ...raw,
    b >> 8,
    b & 255,
    a >> 8,
    a & 255,
  ];
  return [
    ...[137, 80, 78, 71, 13, 10, 26, 10],
    ...pngChunk('IHDR', [...be(w), ...be(h), 8, 2, 0, 0, 0]),
    ...pngChunk('IDAT', z),
    ...pngChunk('IEND', []),
  ];
}
export const pngData = (w: number, h: number): string =>
  `data:image/png;base64,${toBase64(Uint8Array.from(pngBytes(w, h)))}`;

/** Vymyšlené logo 3 : 1 – modrý pruh s kruhem. */
export const LOGO_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100">' +
  '<rect width="300" height="100" fill="#1d4f91"/><circle cx="50" cy="50" r="30" fill="#ffffff"/></svg>';
