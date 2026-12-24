// Stahování z ČÚZK přes Platform (základ 13, navrh-teren 3.1): každý dotaz nejvýš dvakrát po 20 s, takže výpadek
// ohlásí do 45 s. Nic tu nemění projekt – výsledek dostane průvodce a teprve příkaz `terrain.create` ho uloží.
import type { Platform } from '../../persistence/platform.ts';
import { toBase64 } from '../base64.ts';
import type { GridHeights } from '../grid.ts';
import type { JtskBox, JtskPoint, Parcel } from '../types.ts';
import { CuzkError } from './error.ts';
import { dmrBox, dmrGrid, insideCz, OUTSIDE, readHeights, type DmrGrid } from './heights.ts';
import { jpegSize, readParcelPoints, readParcels, readPlaces, type Place } from './replies.ts';
import { geocodeUrl, heightsUrl, isAllowedUrl, parcelPointsUrl, parcelsUrl, photoUrl } from './urls.ts';

export const TIMEOUT_MS = 20_000;
export const NO_REPLY = 'Služba ČÚZK neodpověděla do 20 s, zkoušel jsem to dvakrát.';
export const OFFLINE = 'Služba ČÚZK není dostupná, zkoušel jsem to dvakrát.';
export const NO_CADASTRE_MAP = 'Digitální katastrální mapa tu není.';
const isTimeout = (e: unknown) => e instanceof Error && e.name === 'TimeoutError';
export const MB = 1_048_576;

export type Net = Pick<Platform, 'download'>;

/** Odpověď služby zpracovaná čtečkou `read`; výpadek sítě se jednou zopakuje, špatná odpověď ne. */
export async function get<T>(
  net: Net,
  url: string,
  maxBytes: number,
  read: (b: Uint8Array) => T,
): Promise<T> {
  if (!net.download) throw new CuzkError('Stahování tady nejde, otevři program v prohlížeči.');
  if (!isAllowedUrl(url)) throw new CuzkError('Tahle adresa není mezi povolenými službami.');
  let bytes: Uint8Array | null = null;
  let late = false;
  for (let i = 0; i < 2 && !bytes; i++)
    bytes = await net.download({ url, maxBytes, timeoutMs: TIMEOUT_MS }).catch((e: unknown) => {
      late = isTimeout(e);
      return null;
    });
  if (!bytes) throw new CuzkError(late ? NO_REPLY : OFFLINE);
  if (bytes.length > maxBytes) throw new CuzkError('Odpověď služby ČÚZK je příliš velká.');
  return read(bytes);
}

/** „741662, 1044012“ = Y a X v S-JTSK (kladně i záporně); jiný text null. */
export function readCoordinates(text: string): JtskPoint | null {
  const m = /^\s*-?(\d{6,7}(?:[.,]\d+)?)[\s,;]+-?(\d{6,7}(?:[.,]\d+)?)\s*$/.exec(text);
  if (!m) return null;
  const v = [m[1], m[2]].map((t) => Number((t as string).replace(',', '.')));
  // V S-JTSK je v celé republice X větší než Y, pořadí proto nevadí.
  return [-Math.min(...v), -Math.max(...v)];
}

/** Místa k hledanému textu. Zadané souřadnice se nikam neposílají. */
export async function searchPlaces(net: Net, text: string): Promise<Place[]> {
  const at = readCoordinates(text);
  if (at && !insideCz(...at)) throw new CuzkError(OUTSIDE);
  if (at) return [{ name: text.trim(), kind: 'souřadnice', at }];
  return get(net, geocodeUrl(text.trim().slice(0, 100)), MB, readPlaces);
}

export type Heights = DmrGrid & GridHeights;

/** Výšky čtverce o straně `size` m kolem středu. */
export async function fetchHeights(net: Net, center: JtskPoint, size: number): Promise<Heights> {
  if (!insideCz(...center)) throw new CuzkError(OUTSIDE);
  const g = dmrGrid(center, size);
  const url = heightsUrl(dmrBox(g), g.cols, g.rows);
  return { ...g, ...(await get(net, url, 4 * MB, (b) => readHeights(b, g))) };
}

export const fetchParcels = (net: Net, box: JtskBox): Promise<Omit<Parcel, 'id'>[]> =>
  get(net, parcelsUrl(box), 12 * MB, readParcels);

/** O kolik se výřez míst čísel zvětší: parcela přesahuje okraj a její číslo může ležet za ním. */
const POINTS_MARGIN = 0.5;

export interface SiteParcels {
  readonly parcels: Omit<Parcel, 'id'>[];
  /** Místa čísel přišla z katastru; jinak je program najde uvnitř parcel. */
  readonly labels: boolean;
}

/** Parcely výřezu s místy čísel (podklad situace); výpadek míst čísel parcely nezahodí. */
export async function fetchSiteParcels(net: Net, box: JtskBox): Promise<SiteParcels> {
  const [dx, dy] = [(box.x1 - box.x0) * POINTS_MARGIN, (box.y1 - box.y0) * POINTS_MARGIN];
  const wide = { x0: box.x0 - dx, y0: box.y0 - dy, x1: box.x1 + dx, y1: box.y1 + dy };
  const points = get(net, parcelPointsUrl(wide), 12 * MB, readParcelPoints).catch(() => null);
  const bytes = await get(net, parcelsUrl(box), 12 * MB, (b) => b);
  const labels = await points;
  const parcels = readParcels(bytes, labels ?? undefined);
  // Prázdná odpověď není stažený podklad: uložením by smazala, co ve výřezu je.
  if (!parcels.length) throw new CuzkError(NO_CADASTRE_MAP);
  return { parcels, labels: !!labels };
}

type Pixels = number | { readonly w: number; readonly h: number };

/** Obrázek JPEG jako `data:` adresa; jiný obsah nebo rozměr je chyba se jménem podkladu. */
export const fetchJpeg = (net: Net, url: string, want: { w: number; h: number }, name: string) =>
  get(net, url, 6 * MB, (b) => {
    const size = jpegSize(b);
    if (size?.w !== want.w || size.h !== want.h) throw new CuzkError(`${name} v nečekaném tvaru.`);
    return `data:image/jpeg;base64,${toBase64(b)}`;
  });

/** Ortofoto výřezu jako `data:` adresa; `px` = rozměr obrázku v bodech (číslo = čtverec). */
export const fetchPhoto = (net: Net, box: JtskBox, px: Pixels): Promise<string> => {
  const want = typeof px === 'number' ? { w: px, h: px } : px;
  return fetchJpeg(net, photoUrl(box, want), want, 'Ortofoto přišlo');
};
