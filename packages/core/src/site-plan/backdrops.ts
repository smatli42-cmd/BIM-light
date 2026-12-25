// Seznam podkladů pohledu Situace (navrh-situace 6.2): co je v projektu, v pořadí a síle uložené v pohledu.
import type { Model } from '../model/types.ts';
import { imageBytes } from '../terrain/image-size.ts';
import type { Site, SiteImage } from '../terrain/types.ts';
import type { View } from '../view/types.ts';
import { NETWORK_NAMES } from './networks.ts';
import { defaultLook } from './presets.ts';
import {
  ADDRESSES,
  BOUNDARIES,
  CADASTRE,
  CONTOURS,
  DRAWN_BACKDROPS,
  EMPTY_PLAN,
  isDrawn,
  NUMBERS,
  PLOTS,
  STREETS,
  UTILITIES,
  ZONES,
  type Backdrop,
  type DrawnBackdrop,
  type SitePlan,
} from './types.ts';

export const planOf = (v: Pick<View, 'sitePlan'>): SitePlan => v.sitePlan ?? EMPTY_PLAN;

/** Je pro kreslený podklad v projektu z čeho kreslit? */
const HAS: Readonly<Record<DrawnBackdrop, (s: Site) => boolean>> = {
  [NUMBERS]: (s) => s.parcels.length > 0,
  [BOUNDARIES]: (s) => s.parcels.length > 0,
  [PLOTS]: (s) => s.parcels.some((p) => p.role),
  [CADASTRE]: (s) => !!s.cadastre,
  [CONTOURS]: (s) => !!s.terrain,
  [STREETS]: (s) => !!s.names?.streets.length,
  [ADDRESSES]: (s) => !!s.names?.addresses.length,
  [UTILITIES]: (s) => !!s.utilities?.length,
  [ZONES]: (s) => !!s.utilities?.length,
};

/** Id všech podkladů projektu ve výchozím pořadí shora: kresba, pod ní obrázky od nejnovějšího. */
function available(site: Site | undefined): string[] {
  if (!site) return [];
  const images = [...site.images].reverse().map((i) => i.id);
  return [...DRAWN_BACKDROPS.filter((id) => HAS[id](site)), ...images];
}

/**
 * Podklady pohledu shora dolů. Co pohled ještě nezná, přidá se podle předvolby pohledu: kresba na své místo mezi
 * ostatní kresbu, obrázek vypnutý dolů (stejný snímek smí být v jednom pohledu vidět a v druhém ne). Co v projektu
 * už není, vypadne.
 */
export function viewBackdrops(m: Model, v: Pick<View, 'sitePlan'>): Backdrop[] {
  const have = available(m.site);
  const plan = planOf(v);
  const list = plan.backdrops.filter((b) => have.includes(b.id));
  const rank = (id: string) => (DRAWN_BACKDROPS as readonly string[]).indexOf(id);
  for (const id of have) {
    if (list.some((b) => b.id === id)) continue;
    const own: Backdrop = { id, ...defaultLook(plan.preset, id, imageOfBackdrop(m, id)) };
    const at = isDrawn(id) ? list.findIndex((b) => !isDrawn(b.id) || rank(b.id) > rank(id)) : -1;
    if (at < 0) list.push(own);
    else list.splice(at, 0, own);
  }
  return list;
}

export const imageOfBackdrop = (m: Model, id: string): SiteImage | undefined =>
  m.site?.images.find((i) => i.id === id);

const NAMES: Readonly<Record<DrawnBackdrop, string>> = {
  [NUMBERS]: 'Čísla parcel',
  [BOUNDARIES]: 'Hranice parcel',
  [STREETS]: 'Názvy ulic',
  [ADDRESSES]: 'Adresy',
  [CONTOURS]: 'Vrstevnice',
  [CADASTRE]: 'Budovy a značky',
  [PLOTS]: 'Barvy pozemků',
  [UTILITIES]: 'Přípojky',
  [ZONES]: 'Ochranná pásma',
};
const IMAGE_NAMES = {
  map: 'Topografická mapa',
  cadastre: 'Obrázek katastrální mapy',
  survey: 'Polohopis',
  network: 'Inženýrská síť',
} as const;

/** Název obrázku podle druhu. */
export const imageName = (i: Pick<SiteImage, 'kind' | 'layer'> | undefined): string =>
  i?.layer ? NETWORK_NAMES[i.layer] : i?.kind ? IMAGE_NAMES[i.kind] : 'Letecký snímek';

/** Název podkladu v seznamu. */
export const backdropName = (m: Model, id: string): string =>
  isDrawn(id) ? NAMES[id] : imageName(imageOfBackdrop(m, id));

/** Rozměr uloženého snímku v bodech; poškozený snímek null. */
export const photoPixels = (i: Pick<SiteImage, 'data'>): { w: number; h: number } | null =>
  imageBytes(i.data)?.size ?? null;

/** Velikost jednoho bodu snímku v m. */
export const pixelOf = (i: SiteImage): number => (i.box.x1 - i.box.x0) / Math.max(1, photoPixels(i)?.w ?? 0);
