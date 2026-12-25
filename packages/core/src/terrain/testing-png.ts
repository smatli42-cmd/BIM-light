// Vymyšlený průhledný obrázek PNG (RGBA) pro testy sítí; v programu se nepoužívá.
const table = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (const x of b) c = (table[(c ^ x) & 255] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length + 12);
  const v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  out.set([...type].map((c) => c.charCodeAt(0)), 4);
  out.set(data, 8);
  v.setUint32(data.length + 8, crc(out.subarray(4, data.length + 8)));
  return out;
} // prettier-ignore

/** Nekomprimovaný proud zlib. */
function stored(raw: Uint8Array): Uint8Array {
  const parts: number[] = [0x78, 1];
  for (let i = 0; i < raw.length; i += 65_535) {
    const block = raw.subarray(i, i + 65_535);
    const n = block.length;
    parts.push(i + n >= raw.length ? 1 : 0, n & 255, n >> 8, ~n & 255, (~n >> 8) & 255);
    for (const x of block) parts.push(x);
  }
  let [a, b] = [1, 0];
  for (const x of raw) {
    a = (a + x) % 65_521;
    b = (b + a) % 65_521;
  }
  return Uint8Array.from([...parts, b >> 8, b & 255, a >> 8, a & 255]);
}

/** Obrázek `w` × `h` bodů: kde `on` platí, je plná barva, jinde průhledno. */
export function onePng(
  w: number,
  h: number,
  on: (x: number, y: number) => boolean,
  rgb: readonly [number, number, number] = [20, 99, 214],
): Uint8Array {
  const raw = new Uint8Array(h * (1 + w * 4));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (on(x, y)) raw.set([...rgb, 255], y * (1 + w * 4) + 1 + x * 4);
  const head = new Uint8Array(13);
  const v = new DataView(head.buffer);
  v.setUint32(0, w);
  v.setUint32(4, h);
  head.set([8, 6], 8);
  const all = [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', stored(raw)), chunk('IEND', new Uint8Array(0))]; // prettier-ignore
  return Uint8Array.from(all.flatMap((x) => [...x]));
}
