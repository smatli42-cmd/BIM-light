// Služby ČÚZK pro testy průvodce a e2e: vymyšlený kopec v přesném tvaru skutečných odpovědí. Skutečné služby se
// v testech nikdy nevolají. V programu se nepoužívá.
import { mapAnswer } from './fake-cuzk-map.ts';
import { technicalAnswer } from './fake-technical-map.ts';

const LATTICE = 128;

/** Výška vymyšleného kopce (m Bpv) v bodě S-JTSK. */
export const hill = (e: number, n: number) =>
  250 + 6 * Math.sin((e + 741_485) / 60) + 4 * Math.cos((n + 1_044_032) / 45) + (e + 741_485) * 0.03;

/** TIFF jako od služby: jeden kanál float32 bez komprese v dlaždicích 128 × 128, malý endian. */
function tiff([x0, , , y1]: readonly number[], step: number, w: number, h: number): Uint8Array {
  const [nx, ny] = [Math.ceil(w / LATTICE), Math.ceil(h / LATTICE)];
  const [tiles, bytes] = [nx * ny, LATTICE * LATTICE * 4];
  const tags: [number, number, number, number][] = [
    [256, 4, 1, w], [257, 4, 1, h], [258, 3, 1, 32], [259, 3, 1, 1], [262, 3, 1, 1], [277, 3, 1, 1],
    [322, 4, 1, LATTICE], [323, 4, 1, LATTICE], [324, 4, tiles, 0], [325, 4, tiles, 0], [339, 3, 1, 3],
  ]; // prettier-ignore
  const lists = 8 + 2 + tags.length * 12 + 4;
  const start = lists + (tiles > 1 ? tiles * 8 : 0);
  const v = new DataView(new ArrayBuffer(start + tiles * bytes));
  v.setUint16(0, 0x4949);
  v.setUint16(2, 42, true);
  v.setUint32(4, 8, true);
  v.setUint16(8, tags.length, true);
  tags.forEach(([tag, type, count, value], i) => {
    const at = 10 + i * 12;
    v.setUint16(at, tag, true);
    v.setUint16(at + 2, type, true);
    v.setUint32(at + 4, count, true);
    const list = tag === 324 ? 0 : tag === 325 ? 1 : -1;
    if (list >= 0) v.setUint32(at + 8, tiles > 1 ? lists + list * tiles * 4 : list ? bytes : start, true);
    else if (type === 3) v.setUint16(at + 8, value, true);
    else v.setUint32(at + 8, value, true);
  });
  for (let t = 0; t < tiles; t++) {
    if (tiles > 1) {
      v.setUint32(lists + t * 4, start + t * bytes, true);
      v.setUint32(lists + (tiles + t) * 4, bytes, true);
    }
    for (let r = 0; r < LATTICE; r++)
      for (let c = 0; c < LATTICE; c++) {
        const [col, row] = [(t % nx) * LATTICE + c, Math.floor(t / nx) * LATTICE + r];
        const z = hill((x0 as number) + (col + 0.5) * step, (y1 as number) - (row + 0.5) * step);
        v.setFloat32(start + t * bytes + (r * LATTICE + c) * 4, z, true);
      }
  }
  return new Uint8Array(v.buffer);
}

const json = (v: unknown) => new TextEncoder().encode(JSON.stringify(v));

/** Odpověď podle adresy; snímek je jen hlavička JPEG o objednané velikosti (e2e dodá skutečný obrázek). */
export function answer(url: string): Uint8Array {
  const q = new URL(url, 'https://ags.cuzk.gov.cz/').searchParams;
  const map = technicalAnswer(url) ?? mapAnswer(url);
  if (map) return map;
  const size = (q.get('size') ?? `${q.get('WIDTH')},${q.get('HEIGHT')}`).split(',').map(Number);
  const box = (q.get('bbox') ?? '').split(',').map(Number);
  if (url.includes('findAddressCandidates'))
    return json({
      candidates: [
        {
          address: 'Riegrovy sady, Praha',
          location: { x: -741485.39, y: -1044032.03 },
          attributes: { Type: 'Ulice' },
        },
        {
          address: 'Riegrovy sady 1, Praha',
          location: { x: -741500, y: -1044100 },
          attributes: { Type: 'AdresniMisto' },
        },
      ],
    });
  if (url.includes('dmr5g')) {
    const [w, h] = size as [number, number];
    return tiff(box, ((box[2] as number) - (box[0] as number)) / w, w, h);
  }
  if (/ORTOFOTO|ZTM|wms\.asp/.test(url)) {
    const [w, h] = size as [number, number];
    return Uint8Array.from([
      255,
      216,
      255,
      192,
      0,
      17,
      8,
      h >> 8,
      h & 255,
      w >> 8,
      w & 255,
      3,
      1,
      34,
      0,
      2,
      17,
      1,
      3,
      17,
      1,
    ]);
  }
  const ring = [[-741520, -1044060], [-741450, -1044060], [-741450, -1044000], [-741520, -1044000]]; // prettier-ignore
  return json({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { cisloparcely: '12/3', katastralniuzemi: 727164, vymeraparcely: 4200 },
        geometry: { type: 'Polygon', coordinates: [ring] },
      },
    ],
  });
}
