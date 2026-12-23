// Čtení TIFF s výškami (služba DMR 5G): jedna složka, 32bitová desetinná čísla, bez komprese, dlaždice nebo pásy.
// Soubor je cizí vstup – každá adresa a počet se ověří, jiný tvar se odmítne (navrh-teren 7).
import { CuzkError } from './error.ts';

const TAG = {
  width: 256,
  height: 257,
  bits: 258,
  compression: 259,
  stripOffsets: 273,
  samples: 277,
  rowsPerStrip: 278,
  tileWidth: 322,
  tileHeight: 323,
  tileOffsets: 324,
  format: 339,
} as const;

const bad = (): never => {
  throw new CuzkError('Výšky přišly v nečekaném tvaru.');
};

/** Celočíselné hodnoty značek (SHORT, LONG); ostatní typy se přeskočí. */
function readTags(v: DataView, le: boolean): Map<number, number[]> {
  const size = v.byteLength;
  const at = v.getUint32(4, le);
  if (at + 2 > size) bad();
  const count = v.getUint16(at, le);
  if (at + 2 + 12 * count > size) bad();
  const out = new Map<number, number[]>();
  for (let i = 0; i < count; i++) {
    const p = at + 2 + 12 * i;
    const bytes = { 3: 2, 4: 4 }[v.getUint16(p + 2, le)];
    const n = v.getUint32(p + 4, le);
    if (!bytes) continue;
    const from = bytes * n <= 4 ? p + 8 : v.getUint32(p + 8, le);
    if (n > 100_000 || from + bytes * n > size) bad();
    const get = (k: number) => (bytes === 2 ? v.getUint16(from + 2 * k, le) : v.getUint32(from + 4 * k, le));
    out.set(
      v.getUint16(p, le),
      Array.from({ length: n }, (_, k) => get(k)),
    );
  }
  return out;
}

export interface Raster {
  readonly cols: number;
  readonly rows: number;
  /** Hodnoty po řádcích od severu; null = dlaždice bez dat. */
  readonly at: (col: number, row: number) => number | null;
}

/** Obrázek výšek o očekávané velikosti; jiná velikost nebo tvar = chyba. */
export function readHeightTiff(bytes: Uint8Array, cols: number, rows: number): Raster {
  if (bytes.length < 16) bad();
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const mark = v.getUint16(0);
  const le = mark === 0x4949;
  if ((!le && mark !== 0x4d4d) || v.getUint16(2, le) !== 42) bad();
  const tags = readTags(v, le);
  const one = (tag: number, or = -1) => tags.get(tag)?.[0] ?? or;
  if (one(TAG.width) !== cols || one(TAG.height) !== rows) bad();
  if (one(TAG.bits) !== 32 || one(TAG.format) !== 3 || one(TAG.samples, 1) !== 1) bad();
  if (one(TAG.compression, 1) !== 1) bad();
  const tiled = tags.has(TAG.tileOffsets);
  const [w, h] = tiled ? [one(TAG.tileWidth), one(TAG.tileHeight)] : [cols, one(TAG.rowsPerStrip, rows)];
  const offsets = tags.get(tiled ? TAG.tileOffsets : TAG.stripOffsets) ?? [];
  if (w < 1 || h < 1) bad();
  const across = Math.ceil(cols / w);
  if (offsets.length !== across * Math.ceil(rows / h)) bad();
  const at = (c: number, r: number): number | null => {
    const from = offsets[Math.floor(r / h) * across + Math.floor(c / w)] as number;
    // Místo mimo republiku služba vrátí jako obrázek bez dlaždic, bez chyby.
    if (from === 0) return null;
    const p = from + 4 * ((r % h) * w + (c % w));
    return p + 4 > bytes.length ? bad() : v.getFloat32(p, le);
  };
  return { cols, rows, at };
}
