// Podklady situace S2 z ČÚZK (navrh-situace 3.2, 3.3 a kap. 8, bod 6): rozbalení a čtení katastrální mapy, názvy ulic
// a adresy, území bez digitální mapy. Skutečné služby se nevolají; mapa-zip.json je vymyšlená.
import { describe, expect, it } from 'vitest';
import type { DownloadRequest } from '../../persistence/platform.ts';
import { fromBase64 } from '../base64.ts';
import { CuzkError } from './error.ts';
import { readCadastreDxf } from './dxf-map.ts';
import zips from './fixtures/mapa-zip.json';
import { asBytes, REPLIES } from './fixtures/replies.ts';
import { unzipFirst } from './inflate.ts';
import {
  fetchAreas,
  fetchCadastre,
  fetchCadastreImage,
  fetchNames,
  fetchTopo,
  noDigitalMap,
} from './map-client.ts';
import { joinPaths } from './map-replies.ts';
import { ALLOWED_SERVICES, isAllowedUrl } from './urls.ts';

const T = 'navrh-situace S2';
const [E, N] = [-741_600, -1_044_000];
const BOX = { x0: E - 10, y0: N - 10, x1: E + 50, y1: N + 40 };
const zip = (k: 'deflate' | 'bezKomprese' | 'kratky') => fromBase64(zips[k]) as Uint8Array;
const text = (b: Uint8Array) => String.fromCharCode(...b);
const collection = (...features: unknown[]) => asBytes({ type: 'FeatureCollection', features });
const feature = (geometry: unknown, properties: unknown) => ({ type: 'Feature', geometry, properties });
const area = (kod: number, nazev: string, digital: string) =>
  feature(null, { kod, nazev, existujedigitalnimapa: digital });
const at = (x: number, y: number) => [E + x, N + y];

function net(areas: Uint8Array) {
  const asked: DownloadRequest[] = [];
  const replies: [string, Uint8Array][] = [
    ['MapServer/7/query', areas],
    ['/dxf/ku/', zip('deflate')],
    ['MapServer/3/query', collection(feature({ type: 'Polygon', coordinates: [[at(5, 5), at(12, 5), at(12, 11), at(5, 11), at(5, 5)]] }, {}))],
    ['MapServer/4/query', collection(feature({ type: 'MultiLineString', coordinates: [[at(0, 30), at(20, 30)], [at(20, 30), at(200, 30)]] }, { nazev: 'Vzorová' }))],
    ['MapServer/1/query', collection(feature({ type: 'Point', coordinates: at(8, 8) }, { cislodomovni: 123, cisloorientacni: 4, cisloorientacnipismeno: 'a' }))],
    ['ZTM', REPLIES.photo],
    ['wms.asp', REPLIES.photo],
  ]; // prettier-ignore
  const download = (r: DownloadRequest) => {
    asked.push(r);
    return Promise.resolve(replies.find(([k]) => r.url.includes(k))?.[1] as Uint8Array);
  };
  return { net: { download }, asked };
}
const DIGITAL = collection(area(999_999, 'Vzorov', '1'));

describe(`${T}: soubor katastrální mapy`, () => {
  it('rozbalí archiv komprimovaný i nekomprimovaný a pozná den vydání', () => {
    for (const k of ['deflate', 'bezKomprese'] as const) {
      const f = unzipFirst(zip(k));
      expect(text(f.bytes)).toBe(zips.text.join('\n'));
      expect(f).toMatchObject({ name: '999999.dxf', dated: '2026-12-18' });
    }
    expect(text(unzipFirst(zip('kratky')).bytes)).toBe('aaaaaaaaaaaaaaaabc');
  });

  it('useknutý nebo poškozený archiv je srozumitelná chyba, ne zacyklení', () => {
    const whole = zip('deflate');
    expect(() => unzipFirst(whole.slice(0, 200))).toThrow(/poškozená/);
    expect(() => unzipFirst(new Uint8Array(0))).toThrow(/poškozená/);
    for (let i = 45; i < 400; i += 7) {
      const broken = whole.slice();
      broken[i] = 255 - (broken[i] as number);
      try {
        unzipFirst(broken);
      } catch (e) {
        expect(e).toBeInstanceOf(CuzkError);
      }
    }
  });

  it('z mapy vezme vnitřní kresbu a značky ve výřezu; hranice, texty a cizí bloky ne', () => {
    const m = readCadastreDxf(unzipFirst(zip('deflate')).bytes, BOX);
    expect(m.lines).toHaveLength(2);
    // Čára do 200 m skončí na okraji výřezu.
    expect(m.lines[1]).toEqual([at(20, 10), at(50, 10)]);
    expect(m.marks).toEqual([{ symbol: '3_05', at: at(15, 15) }]);
    expect(m.symbols['3_05']).toHaveLength(2);
    expect(() => readCadastreDxf(new Uint8Array([48, 10, 65]), BOX)).toThrow(/tvaru/);
  });
});

describe(`${T}: stažení podkladů`, () => {
  it('katastrální mapa, ulice, adresy a mapy jdou jen na povolené adresy', async () => {
    const { net: n, asked } = net(DIGITAL);
    const areas = await fetchAreas(n, BOX);
    expect(areas).toEqual([{ code: 999_999, name: 'Vzorov', digital: true }]);
    const map = await fetchCadastre(n, BOX, areas);
    expect(map).toMatchObject({ dated: '2026-12-18', marks: [{ symbol: '3_05' }] });
    expect(map.buildings[0]?.[0]).toHaveLength(4);
    const names = await fetchNames(n, BOX);
    expect(names.addresses).toEqual([{ text: '123/4a', at: at(8, 8) }]);
    // Navazující úseky jsou jedna osa, uříznutá výřezem.
    expect(names.streets).toEqual([{ name: 'Vzorová', line: expect.arrayContaining([at(0, 30), at(50, 30)]) }]); // prettier-ignore
    await fetchTopo(n, BOX, { w: 64, h: 64 });
    await fetchCadastreImage(n, BOX, { w: 64, h: 64 });
    expect(asked).toHaveLength(7);
    for (const { url } of asked) expect(isAllowedUrl(url), url).toBe(true);
    const services = asked.map((a) => a.url.split('?')[0]).filter((u) => !u?.endsWith('.zip'));
    for (const s of services) expect(ALLOWED_SERVICES).toContain(s);
  });

  it('6: území bez digitální mapy řekne proč, soubor se nestahuje', async () => {
    const { net: n, asked } = net(collection(area(670_553, 'Kostelní Vydří', '0')));
    const areas = await fetchAreas(n, BOX);
    const why = 'Území Kostelní Vydří nemá digitální katastrální mapu, katastr ji vede jen jako obrázek.';
    expect(noDigitalMap(areas)).toBe(why);
    await expect(fetchCadastre(n, BOX, areas)).rejects.toThrow(why);
    expect(asked).toHaveLength(1);
    expect(noDigitalMap([{ code: 1, name: 'A', digital: true }])).toBeNull();
  });

  it.each([
    'https://services.cuzk.gov.cz/dxf/ku/../../x.zip',
    'https://services.cuzk.gov.cz/dxf/ku/727164.zip?x=1',
    'https://services.cuzk.gov.cz/dxf/ku/7271640.zip',
    'https://services.cuzk.gov.cz.zlo.cz/dxf/ku/727164.zip',
    'http://services.cuzk.gov.cz/dxf/ku/727164.zip',
    'https://nahlizenidokn.cuzk.gov.cz/',
  ])('%s neprojde', (url) => expect(isAllowedUrl(url)).toBe(false));

  it('osy ulic: opačně nakreslené úseky se spojí, rozcestí zůstane rozdělené', () => {
    const p = (x: number, y: number) => [x, y] as const;
    expect(joinPaths([[p(0, 0), p(1, 0)], [p(2, 0), p(1, 0)]])).toHaveLength(1); // prettier-ignore
    expect(joinPaths([[p(0, 0), p(1, 0)], [p(5, 5), p(6, 5)]])).toHaveLength(2); // prettier-ignore
  });
});
