// Seznam podkladů pohledu Situace (navrh-situace 6.2): co je v projektu, v pořadí a síle uložené v pohledu.
import type { Model } from '../model/types.ts';
import { fromBase64 } from '../terrain/base64.ts';
import { jpegSize } from '../terrain/cuzk/replies.ts';
import type { Site, SiteImage } from '../terrain/types.ts';
import type { View } from '../view/types.ts';
import { BOUNDARIES, EMPTY_PLAN, NUMBERS, type Backdrop, type SitePlan } from './types.ts';

export const planOf = (v: Pick<View, 'sitePlan'>): SitePlan => v.sitePlan ?? EMPTY_PLAN;

/** Id všech podkladů projektu ve výchozím pořadí shora: čísla, hranice, snímky od nejnovějšího. */
function available(site: Site | undefined): string[] {
  if (!site) return [];
  const images = [...site.images].reverse().map((i) => i.id);
  return [...(site.parcels.length ? [NUMBERS, BOUNDARIES] : []), ...images];
}

/**
 * Podklady pohledu shora dolů. Co pohled ještě nezná, přidá se: parcely zapnuté nahoru, snímek vypnutý dolů
 * (stejný snímek smí být v jednom pohledu vidět a v druhém ne). Co v projektu už není, vypadne.
 */
export function viewBackdrops(m: Model, v: Pick<View, 'sitePlan'>): Backdrop[] {
  const have = available(m.site);
  const own = planOf(v).backdrops.filter((b) => have.includes(b.id));
  const missing = have.filter((id) => !own.some((b) => b.id === id));
  const isLine = (id: string) => id === NUMBERS || id === BOUNDARIES;
  const add = (id: string): Backdrop => ({ id, visible: isLine(id), strength: 100 });
  return [...missing.filter(isLine).map(add), ...own, ...missing.filter((id) => !isLine(id)).map(add)];
}

export const imageOfBackdrop = (m: Model, id: string): SiteImage | undefined =>
  m.site?.images.find((i) => i.id === id);

/** Název podkladu v seznamu. */
export const backdropName = (id: string): string =>
  id === NUMBERS ? 'Čísla parcel' : id === BOUNDARIES ? 'Hranice parcel' : 'Letecký snímek';

/** Rozměr uloženého snímku v bodech; poškozený snímek null. */
export function photoPixels(i: Pick<SiteImage, 'data'>): { w: number; h: number } | null {
  const bytes = fromBase64(i.data.slice(i.data.indexOf(',') + 1));
  return bytes && jpegSize(bytes);
}

/** Velikost jednoho bodu snímku v m. */
export const pixelOf = (i: SiteImage): number => (i.box.x1 - i.box.x0) / Math.max(1, photoPixels(i)?.w ?? 0);
