// JPEG do PDF: obrazová data beze změny, ale bez údajů o fotce (autor, přístroj, poloha). Otočení z těchto údajů
// se přečte a použije při kreslení, jinak by logo leželo jinak než na obrazovce.

/** Matice v jednotkovém čtverci (osa y nahoru) pro otočení 1–8 podle Exif. */
const TURNS: readonly (readonly number[])[] = [
  [1, 0, 0, 1, 0, 0],
  [-1, 0, 0, 1, 1, 0],
  [-1, 0, 0, -1, 1, 1],
  [1, 0, 0, -1, 0, 1],
  [0, -1, -1, 0, 1, 1],
  [0, -1, 1, 0, 0, 1],
  [0, 1, 1, 0, 0, 0],
  [0, 1, -1, 0, 1, 0],
];

export interface CleanJpeg {
  readonly bytes: Uint8Array;
  readonly turn: readonly number[];
  /** Otočení o čtvrt kruhu: šířka a výška se prohodí. */
  readonly swapped: boolean;
}

/** Otočení (1–8) z části Exif; bez údaje 1. */
function orientation(v: DataView): number {
  if (v.byteLength < 14 || v.getUint32(0) !== 0x45786966) return 1;
  const little = v.getUint16(6) === 0x4949;
  const dir = 6 + v.getUint32(10, little);
  if (dir + 2 > v.byteLength) return 1;
  for (let i = 0; i < v.getUint16(dir, little); i++) {
    const at = dir + 2 + i * 12;
    if (at + 10 > v.byteLength) break;
    if (v.getUint16(at, little) === 0x0112) return v.getUint16(at + 8, little);
  }
  return 1;
}

/** Údaje navíc: APP1 (Exif, XMP), APP3–APP13, APP15 a komentář. Zůstává JFIF, barevný profil a značka Adobe. */
const personal = (marker: number) =>
  marker === 0xfe || (marker >= 0xe1 && marker <= 0xef && marker !== 0xe2 && marker !== 0xee);

export function cleanJpeg(data: Uint8Array): CleanJpeg {
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const keep: Uint8Array[] = [data.subarray(0, 2)];
  let [at, turn] = [2, 1];
  while (at + 4 <= data.length && v.getUint8(at) === 0xff) {
    const marker = v.getUint8(at + 1);
    if (marker === 0xda) break;
    const end = at + 2 + v.getUint16(at + 2);
    if (end > data.length) break;
    if (marker === 0xe1 && turn === 1)
      turn = orientation(new DataView(data.buffer, data.byteOffset + at + 4, end - at - 4));
    if (!personal(marker)) keep.push(data.subarray(at, end));
    at = end;
  }
  keep.push(data.subarray(at));
  const bytes = new Uint8Array(keep.reduce((n, k) => n + k.length, 0));
  keep.reduce((n, k) => (bytes.set(k, n), n + k.length), 0);
  return { bytes, turn: TURNS[turn - 1] ?? (TURNS[0] as readonly number[]), swapped: turn >= 5 && turn <= 8 };
}
