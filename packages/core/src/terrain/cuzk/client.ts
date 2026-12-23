// Stahování z ČÚZK přes Platform (základ 13, navrh-teren 3.1): každý dotaz nejvýš dvakrát po 20 s, takže výpadek
// ohlásí do 45 s. Nic tu nemění projekt – výsledek dostane průvodce a teprve příkaz `terrain.create` ho uloží.
import type { Platform } from '../../persistence/platform.ts';
import { toBase64 } from '../base64.ts';
import type { GridHeights } from '../grid.ts';
import type { JtskBox, JtskPoint, Parcel } from '../types.ts';
import { CuzkError } from './error.ts';
import { dmrBox, dmrGrid, insideCz, OUTSIDE, readHeights, type DmrGrid } from './heights.ts';
import { jpegSize, readParcels, readPlaces, type Place } from './replies.ts';
import { geocodeUrl, heightsUrl, isAllowedUrl, parcelsUrl, photoUrl } from './urls.ts';

export const TIMEOUT_MS = 20_000;
export const NO_REPLY = 'Služba ČÚZK neodpověděla do 20 s, zkoušel jsem to dvakrát.';
export const OFFLINE = 'Služba ČÚZK není dostupná, zkoušel jsem to dvakrát.';
const isTimeout = (e: unknown) => e instanceof Error && e.name === 'TimeoutError';
const MB = 1_048_576;

type Net = Pick<Platform, 'download'>;

/** Odpověď služby zpracovaná čtečkou `read`; výpadek sítě se jednou zopakuje, špatná odpověď ne. */
async function get<T>(net: Net, url: string, maxBytes: number, read: (b: Uint8Array) => T): Promise<T> {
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

/** Ortofoto výřezu jako `data:` adresa; `px` = strana obrázku v bodech. */
export const fetchPhoto = (net: Net, box: JtskBox, px: number): Promise<string> =>
  get(net, photoUrl(box, px), 6 * MB, (b) => {
    const size = jpegSize(b);
    if (size?.w !== px || size.h !== px) throw new CuzkError('Ortofoto přišlo v nečekaném tvaru.');
    return `data:image/jpeg;base64,${toBase64(b)}`;
  });
