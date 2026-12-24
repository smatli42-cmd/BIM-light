// Rozbalení ZIP bez závislostí a bez prohlížeče (základ 9): katastrální mapa přichází jako jeden zabalený soubor.
// Postup DEFLATE podle RFC 1951. Cizí vstup: hlídá se délka výsledku a každý odkaz zpět.
import { CuzkError } from './error.ts';

const BROKEN = 'Katastrální mapa přišla poškozená.';
const bad = (): never => {
  throw new CuzkError(BROKEN);
};

/** Délky (symboly 257–285) a vzdálenosti (0–29): základ a počet bitů navíc. */
const LEN = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258]; // prettier-ignore
const LEN_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577]; // prettier-ignore
const DIST_BITS = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13]; // prettier-ignore
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/** Strom kódů: počet kódů každé délky a symboly seřazené podle kódu. */
interface Tree {
  readonly count: Uint16Array;
  readonly symbols: Uint16Array;
}

function tree(lengths: readonly number[]): Tree {
  const count = new Uint16Array(16);
  for (const l of lengths) (count[l] as number)++;
  count[0] = 0;
  const start = new Uint16Array(16);
  for (let i = 1; i < 16; i++) start[i] = (start[i - 1] as number) + (count[i - 1] as number);
  const symbols = new Uint16Array(lengths.length);
  lengths.forEach((l, s) => l && (symbols[(start[l] as number)++] = s));
  return { count, symbols };
}

class Bits {
  private at = 0;
  private hold = 0;
  private have = 0;
  constructor(private readonly src: Uint8Array) {}

  take(n: number): number {
    while (this.have < n) {
      if (this.at >= this.src.length) bad();
      this.hold |= (this.src[this.at++] as number) << this.have;
      this.have += 8;
    }
    const v = this.hold & ((1 << n) - 1);
    this.hold >>>= n;
    this.have -= n;
    return v;
  }

  symbol({ count, symbols }: Tree): number {
    let [code, first, index] = [0, 0, 0];
    for (let len = 1; len < 16; len++) {
      code |= this.take(1);
      const n = count[len] as number;
      if (code - n < first) return symbols[index + code - first] as number;
      index += n;
      first = (first + n) << 1;
      code <<= 1;
    }
    return bad();
  }

  /** Nezabalený blok: zarovnání na bajt, délka, data. */
  stored(): Uint8Array {
    this.hold = this.have = 0;
    const [a, b] = [this.src[this.at], this.src[this.at + 1]];
    if (a === undefined || b === undefined) return bad();
    const from = this.at + 4;
    this.at = from + (a | (b << 8));
    return this.at > this.src.length ? bad() : this.src.subarray(from, this.at);
  }
}

const FIXED = [
  tree(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))),
  tree(Array.from({ length: 30 }, () => 5)),
] as const;

/** Stromy zapsané v hlavičce bloku. */
function dynamicTrees(bits: Bits): readonly [Tree, Tree] {
  const [nl, nd, nc] = [bits.take(5) + 257, bits.take(5) + 1, bits.take(4) + 4];
  const small = Array.from({ length: 19 }, () => 0);
  for (const k of ORDER.slice(0, nc)) small[k] = bits.take(3);
  const codes = tree(small);
  const all: number[] = [];
  while (all.length < nl + nd) {
    const s = bits.symbol(codes);
    if (s < 16) all.push(s);
    else {
      const value = s === 16 ? (all.at(-1) ?? bad()) : 0;
      const n = s === 16 ? 3 + bits.take(2) : s === 17 ? 3 + bits.take(3) : 11 + bits.take(7);
      for (let i = 0; i < n; i++) all.push(value);
    }
  }
  return all.length > nl + nd ? bad() : [tree(all.slice(0, nl)), tree(all.slice(nl))];
}

/** Rozbalí DEFLATE do pole předem známé délky `size`. */
export function inflate(src: Uint8Array, size: number): Uint8Array {
  const bits = new Bits(src);
  const out = new Uint8Array(size);
  let at = 0;
  for (let last = 0; !last;) {
    last = bits.take(1);
    const kind = bits.take(2);
    if (kind === 0) {
      const part = bits.stored();
      if (at + part.length > size) bad();
      out.set(part, at);
      at += part.length;
      continue;
    }
    const [codes, distances] = kind === 1 ? FIXED : kind === 2 ? dynamicTrees(bits) : bad();
    for (let s = bits.symbol(codes); s !== 256; s = bits.symbol(codes)) {
      if (s < 256) {
        if (at >= size) bad();
        out[at++] = s;
        continue;
      }
      const len = (LEN[s - 257] ?? bad()) + bits.take(LEN_BITS[s - 257] ?? 0);
      const d = bits.symbol(distances);
      const back = (DIST[d] ?? bad()) + bits.take(DIST_BITS[d] ?? 0);
      if (back > at || at + len > size) bad();
      for (let i = 0; i < len; i++, at++) out[at] = out[at - back] as number;
    }
  }
  return at === size ? out : bad();
}

export interface ZipFile {
  readonly name: string;
  /** Den souboru v archivu RRRR-MM-DD. */
  readonly dated: string;
  readonly bytes: Uint8Array;
}

/** Největší rozbalená mapa území (největší územní soubory mají kolem 60 MB). */
const MAX_UNPACKED = 160 * 1_048_576;

/** První soubor archivu ZIP (podle seznamu na konci, kde jsou velikosti vždy). */
export function unzipFirst(zip: Uint8Array): ZipFile {
  const u16 = (i: number) => (zip[i] as number) | ((zip[i + 1] as number) << 8);
  const u32 = (i: number) => (u16(i) | (u16(i + 2) << 16)) >>> 0;
  let end = zip.length - 22;
  while (end >= 0 && u32(end) !== 0x06054b50) end--;
  const dir = end < 0 ? -1 : u32(end + 16);
  if (dir < 0 || dir + 46 > zip.length || u32(dir) !== 0x02014b50) return bad();
  const [method, day, packed, size, name, local] = [
    u16(dir + 10), u16(dir + 14), u32(dir + 20), u32(dir + 24), u16(dir + 28), u32(dir + 42),
  ]; // prettier-ignore
  if (size > MAX_UNPACKED) throw new CuzkError('Katastrální mapa území je příliš velká.');
  if (local + 30 > zip.length || u32(local) !== 0x04034b50) return bad();
  const from = local + 30 + u16(local + 26) + u16(local + 28);
  const data = zip.subarray(from, from + packed);
  if (data.length < packed || (method !== 0 && method !== 8)) return bad();
  const two = (v: number) => String(v).padStart(2, '0');
  return {
    name: String.fromCharCode(...zip.subarray(dir + 46, dir + 46 + name)),
    dated: `${1980 + (day >> 9)}-${two((day >> 5) & 15)}-${two(day & 31)}`,
    bytes: method ? inflate(data, size) : data,
  };
}
