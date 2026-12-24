import { describe, expect, it } from 'vitest';
import { gridHeightAt } from '../grid.ts';
import type { GridSource } from '../types.ts';
import {
  fetchHeights,
  fetchParcels,
  fetchPhoto,
  fetchSiteParcels,
  NO_REPLY,
  OFFLINE,
  searchPlaces,
  TIMEOUT_MS,
} from './client.ts';
import { asBytes, CENTER, fakeNet, REPLIES } from './fixtures/replies.ts';
import { dmrGrid, OUTSIDE, readHeights } from './heights.ts';
import { readParcels, readPlaces } from './replies.ts';
import { ALLOWED_SERVICES, isAllowedUrl, parcelsUrl } from './urls.ts';

const BOX = { x0: -741682, y0: -1044032, x1: -741642, y1: -1043992 };
const patched = (at: number, value: number, bytes = REPLIES.heights) => {
  const b = bytes.slice();
  new DataView(b.buffer).setUint16(at, value, true);
  return b;
};

describe('navrh-teren T1a 2: výšky odpovídají službě ČÚZK', () => {
  it('v bodech sítě i mezi nimi se výška liší od služby nejvýš o 5 cm', async () => {
    const h = await fetchHeights(fakeNet().net, CENTER, 40);
    const g: GridSource = { ...h, id: 'g', kind: 'grid', origin: 'cuzk', fetched: '2026-12-23' };
    expect(REPLIES.points).toHaveLength(32);
    for (const [e, n, z] of REPLIES.points) {
      const own = gridHeightAt(g, e, n);
      expect(own, `${e} ${n}`).not.toBeNull();
      expect(Math.abs((own as number) - z), `${e} ${n}`).toBeLessThan(0.05);
    }
  });

  it('síť leží na bodech služby: posun středu o necelé 2 m vybere jiné body, ne přepočtené výšky', () => {
    const [a, b] = [dmrGrid([-741662, -1044012], 200), dmrGrid([-741660.9, -1044012], 200)];
    expect(a.cols * a.rows).toBe(10_201);
    expect((b.x0 - a.x0) % 2).toBe(0);
  });
});

describe('navrh-teren T1a 4 a 5: výpadek a místo mimo republiku', () => {
  it('výpadek: dva pokusy po 20 s, pak česká hláška (do 45 s)', async () => {
    const { net, asked } = fakeNet(9);
    await expect(fetchHeights(net, CENTER, 40)).rejects.toThrow(NO_REPLY);
    expect(asked).toHaveLength(2);
    expect(asked.length * TIMEOUT_MS).toBeLessThanOrEqual(45_000);
    await expect(fetchHeights(fakeNet(9, 'TypeError').net, CENTER, 40)).rejects.toThrow(OFFLINE);
  });

  it('jeden výpadek se sám zopakuje', async () => {
    const { net, asked } = fakeNet(1);
    await expect(searchPlaces(net, 'Riegrovy sady, Praha')).resolves.not.toHaveLength(0);
    expect(asked).toHaveLength(2);
  });

  it('mimo republiku: daleko se neposílá nic, za hranicí rozhodnou prázdné výšky', async () => {
    const { net, asked } = fakeNet();
    await expect(fetchHeights(net, [-300_000, -1_000_000], 40)).rejects.toThrow(OUTSIDE);
    await expect(searchPlaces(net, '300000, 1000000')).rejects.toThrow(OUTSIDE);
    expect(asked).toHaveLength(0);
    expect(() => readHeights(REPLIES.outside, dmrGrid(CENTER, 40))).toThrow(OUTSIDE);
  });
});

describe('navrh-teren 3.1: odpověď služby je cizí vstup', () => {
  const grid = dmrGrid(CENTER, 40);
  // Pořadí značek v souboru: první je šířka (256) na adrese 8 + 2; hodnota je 8 bajtů za značkou.
  const at = (tag: number) => {
    const v = new DataView(REPLIES.heights.buffer);
    const from = v.getUint32(4, true) + 2;
    for (let i = 0; i < 40; i++) if (v.getUint16(from + 12 * i, true) === tag) return from + 12 * i;
    throw new Error(`značka ${tag}`);
  };
  it.each([
    ['jiná velikost', () => patched(at(256) + 8, 22)],
    ['jiný typ čísel', () => patched(at(339) + 8, 1)],
    ['komprese', () => patched(at(259) + 8, 5)],
    ['adresa dlaždice mimo soubor', () => patched(at(324) + 10, 0x7fff)],
    [
      'počet značek mimo soubor',
      () => patched(new DataView(REPLIES.heights.buffer).getUint32(4, true), 60_000),
    ],
    ['uříznutý soubor', () => REPLIES.heights.slice(0, 1500)],
    ['prázdný soubor', () => new Uint8Array(0)],
    ['text místo obrázku', () => asBytes({ error: { code: 400 } })],
  ])('výšky: %s se odmítne', (_, make) => {
    expect(() => readHeights(make(), grid)).toThrow(/nečekaném tvaru/);
  });

  it('výšky mimo rozsah republiky jsou chybějící, ne nula', () => {
    const b = REPLIES.heights.slice();
    const v = new DataView(b.buffer);
    v.setFloat32(v.getUint32(at(324) + 8, true), 0, true);
    const h = readHeights(b, grid);
    const g: GridSource = { ...grid, ...h, id: 'g', kind: 'grid', origin: 'cuzk', fetched: '2026-12-23' };
    expect(gridHeightAt(g, grid.x0, grid.y0 + 40)).toBeNull();
    expect(gridHeightAt(g, grid.x0 + 2, grid.y0 + 40)).toBeGreaterThan(240);
  });

  it('parcely: číslo, katastr, výměra a obrysy; poškozená parcela se vynechá, cizí tvar je chyba', () => {
    const list = readParcels(REPLIES.parcels);
    expect(list.map((p) => p.number)).toContain('2281/1');
    expect(list[0]).toMatchObject({ origin: 'cuzk', cadastre: 727164 });
    expect(list[0]!.rings[0]!.length).toBeGreaterThan(3);
    const feature = (geometry: unknown, cisloparcely: unknown = '1') => ({
      type: 'Feature',
      properties: { cisloparcely, katastralniuzemi: 1 },
      geometry,
    });
    const ring = [[-741000, -1044000], [-741010, -1044000], [-741010, -1044010]]; // prettier-ignore
    const wrap = (...features: unknown[]) => asBytes({ type: 'FeatureCollection', features });
    expect(readParcels(wrap(feature({ type: 'Polygon', coordinates: [ring] })))).toHaveLength(1);
    const broken = [
      feature(null),
      feature({ type: 'Polygon', coordinates: [[['a', 1]]] }),
      feature({ type: 'Polygon', coordinates: [[[1, 2], [3, 4], [5, 6]]] }), // prettier-ignore
      feature({ type: 'Point', coordinates: [1, 2] }),
      feature({ type: 'Polygon', coordinates: [ring] }, 5),
      null,
    ];
    expect(readParcels(wrap(...broken))).toEqual([]);
    expect(() => readParcels(asBytes({ features: 5 }))).toThrow(/tvaru/);
    expect(() => readParcels(asBytes({ error: { code: 500 } }))).toThrow(/odmítla/);
    expect(() => readParcels(Uint8Array.from([255, 254]))).toThrow(/nečekanou/);
  });

  it('navrh-situace 3.3: stavební parcela má předponu „st.“, pozemková se stejným číslem ne', () => {
    // Skutečná odpověď z Libhoště (k. ú. 682683), kde mají obě řady vlastní čísla.
    const numbers = readParcels(REPLIES.buildingParcels).map((p) => p.number);
    expect(numbers).toContain('st. 882');
    expect(numbers).toContain('179/1');
    expect(parcelsUrl(BOX)).toContain('druhcislovanikod');
  });

  it('hledání: ulice i adresa s druhem slovem, cizí tvar je chyba', () => {
    const list = readPlaces(REPLIES.places);
    expect(list[0]).toMatchObject({ name: 'Riegrovy sady, Praha', kind: 'ulice' });
    expect(readPlaces(asBytes({ candidates: [{ address: 'x', location: { x: 'NaN', y: 1 } }] }))).toEqual([]);
    expect(() => readPlaces(asBytes({ neco: 1 }))).toThrow(/nečekanou/);
  });

  it('ortofoto: jen JPEG o objednané velikosti', async () => {
    await expect(fetchPhoto(fakeNet().net, BOX, 64)).resolves.toMatch(/^data:image\/jpeg;base64,/);
    await expect(fetchPhoto(fakeNet().net, BOX, 128)).rejects.toThrow(/tvaru/);
  });

  it('příliš velká odpověď se odmítne', async () => {
    const net = { download: () => Promise.resolve(new Uint8Array(13 * 1_048_576)) };
    await expect(fetchParcels(net, BOX)).rejects.toThrow(/velká/);
  });
});

describe('navrh-teren 3.1: povolené adresy jsou pevný seznam', () => {
  it('jen služby ČÚZK z pevného seznamu, celá cesta', async () => {
    const { net, asked } = fakeNet();
    await searchPlaces(net, 'Praha & https://zlo.cz/?x=');
    await fetchHeights(net, CENTER, 40);
    await fetchParcels(net, BOX);
    await fetchPhoto(net, BOX, 64);
    await fetchSiteParcels(net, BOX);
    expect(asked).toHaveLength(6);
    for (const { url } of asked) expect(ALLOWED_SERVICES).toContain(url.split('?')[0]);
    for (const { url } of asked) {
      expect(isAllowedUrl(url)).toBe(true);
      expect(new RegExp('^https://ags\\.cuzk\\.gov\\.cz/arcgis').test(url)).toBe(true);
    }
    expect(asked[0]!.url).toContain(encodeURIComponent('Praha & https://zlo.cz/?x='));
  });

  it.each([
    'https://zlo.cz/?u=https://ags.cuzk.gov.cz/',
    'https://ags.cuzk.gov.cz.zlo.cz/arcgis?x',
    'https://ags.cuzk.gov.cz/arcgis/rest/services/jina?x',
    'http://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO/MapServer/export?x',
  ])('%s neprojde', (url) => expect(isAllowedUrl(url)).toBe(false));

  it('zadané souřadnice Y, X se nikam neposílají', async () => {
    const { net, asked } = fakeNet();
    expect(await searchPlaces(net, '741 662'.replace(' ', '') + ', 1044012,5')).toMatchObject([
      { kind: 'souřadnice', at: [-741662, -1044012.5] },
    ]);
    expect(asked).toHaveLength(0);
  });
});
