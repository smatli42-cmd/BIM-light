// Stažení podkladů pro výkres (navrh-situace 6.1 a kap. 7): co se k čemu stahuje, jak jemně a jakými příkazy se to uloží.
// Používá ho okno Přidat podklady i nástroj AI, takže výsledek je stejný. Do sítě jde až zavolání `fetchPart`.
import { CuzkError } from '../terrain/cuzk/error.ts';
import { fetchPhoto, fetchSiteParcels, NO_CADASTRE_MAP, type Net } from '../terrain/cuzk/client.ts';
import { fetchAreas, fetchCadastre, fetchCadastreImage, fetchNames, fetchTopo, noDigitalMap } from '../terrain/cuzk/map-client.ts'; // prettier-ignore
import type { CadastreArea, CadastreMap, JtskBox, Parcel, SiteNames } from '../terrain/types.ts';
import { photoSize, type SiteSheet, type SiteSheetKey } from './sheets.ts';

/** Co jde stáhnout; `picture` = obrázek katastrální mapy pro území bez digitální mapy. */
export type SitePart = 'parcels' | 'cadastre' | 'names' | 'photo' | 'map' | 'picture';
export const SITE_PARTS: readonly SitePart[] = ['parcels', 'cadastre', 'names', 'photo', 'map', 'picture'];
export const SITE_PART_NAMES: Readonly<Record<SitePart, string>> = {
  parcels: 'Parcely a čísla',
  cadastre: 'Katastrální mapa se značkami',
  names: 'Názvy ulic a adresy',
  photo: 'Letecký snímek',
  map: 'Topografická mapa',
  picture: 'Obrázek katastrální mapy',
};
/** Co výkres potřebuje; uživatel to v okně změní. */
export const SHEET_PARTS: Readonly<Record<SiteSheetKey, readonly SitePart[]>> = {
  c1: ['parcels', 'map'],
  c2: ['parcels', 'cadastre', 'names', 'photo'],
  c3: ['parcels', 'names', 'photo'],
};

type Pixels = { readonly w: number; readonly h: number };
type Size = Pick<SiteSheet, 'width' | 'depth'>;
/** Bajtů uloženého obrázku na bod (změřeno 24. 12. 2026, text je o třetinu delší než soubor). */
const WEIGHT = { photo: 0.36, map: 0.38, picture: 0.12 } as const;
const isPicture = (p: SitePart): p is keyof typeof WEIGHT => p in WEIGHT;

/** Rozměr obrázku v bodech pro výřez `size` na výkrese `sheet`. */
export const partPixels = (part: 'photo' | 'map' | 'picture', size: Size, sheet: SiteSheet): Pixels =>
  photoSize({ ...size, pixel: part === 'photo' ? sheet.pixel : sheet.mapPixel });

/** Přírůstek projektu (B): obrázky podle bodů, kresba podle plochy (parcel je asi 13 na hektar po 1 kB). */
export function partBytes(part: SitePart, size: Size, sheet: SiteSheet): number {
  if (isPicture(part)) {
    const { w, h } = partPixels(part, size, sheet);
    return w * h * WEIGHT[part];
  }
  const parcels = Math.max(20, ((size.width * size.depth) / 10_000) * 13) * 1000;
  return part === 'parcels' ? parcels : part === 'cadastre' ? parcels * 1.5 : parcels / 5;
}

export interface FetchedParts {
  readonly areas?: readonly CadastreArea[];
  readonly parcels?: readonly Omit<Parcel, 'id'>[];
  readonly cadastre?: Pick<CadastreMap, 'lines' | 'marks' | 'symbols' | 'buildings' | 'dated'>;
  readonly names?: Pick<SiteNames, 'streets' | 'addresses'>;
  readonly photo?: string;
  readonly map?: string;
  readonly picture?: string;
}

export interface PartOrder {
  readonly box: JtskBox;
  readonly size: Size;
  readonly sheet: SiteSheet;
  /** Území výřezu, když už je volající zná. */
  readonly areas?: readonly CadastreArea[] | undefined;
}

/** Stáhne jeden podklad výřezu; projekt nemění. */
export async function fetchPart(net: Net, part: SitePart, o: PartOrder): Promise<FetchedParts> {
  const { box } = o;
  switch (part) {
    case 'parcels': {
      const parcels = await fetchSiteParcels(net, box).catch((e: unknown) => {
        // Prázdná odpověď v území bez digitální mapy má srozumitelný důvod.
        const why = e instanceof CuzkError && e.message === NO_CADASTRE_MAP && noDigitalMap(o.areas ?? []);
        throw why ? new CuzkError(why) : e;
      });
      return { parcels: parcels.parcels };
    }
    case 'cadastre': {
      const areas = o.areas ?? (await fetchAreas(net, box));
      return { cadastre: await fetchCadastre(net, box, areas), areas };
    }
    case 'names':
      return { names: await fetchNames(net, box) };
    case 'photo':
      return { photo: await fetchPhoto(net, box, partPixels(part, o.size, o.sheet)) };
    case 'map':
      return { map: await fetchTopo(net, box, partPixels(part, o.size, o.sheet)) };
    case 'picture':
      return { picture: await fetchCadastreImage(net, box, partPixels(part, o.size, o.sheet)) };
  }
}

/** Příkaz jádra a jeho parametry. */
export type StoreCommand = readonly [name: string, params: Readonly<Record<string, unknown>>];

/** Příkazy, které stažené podklady uloží a zapnou v pohledu `viewId`. */
export function storeCommands(got: FetchedParts, box: JtskBox, day: string, viewId?: string): StoreCommand[] {
  const from = { origin: 'cuzk', fetched: day } as const;
  const view = viewId ? { viewId } : {};
  const areas = got.areas?.length ? { areas: got.areas } : {};
  const out: StoreCommand[] = [];
  if (got.parcels) out.push(['site.setParcels', { parcels: got.parcels.map((p) => ({ ...p, ...from })), box, ...areas }]); // prettier-ignore
  if (got.cadastre) out.push(['site.setCadastre', { cadastre: { ...got.cadastre, box, ...from }, ...areas, ...view }]); // prettier-ignore
  if (got.names) out.push(['site.setNames', { names: { ...got.names, box, ...from }, ...view }]);
  // Odspodu: mapa, snímek a nahoře obrázek katastru.
  const image = (data: string | undefined, kind?: 'map' | 'cadastre') =>
    data &&
    out.push([
      'site.addBackdrop',
      { image: { data, box, ...from, ...(kind && { kind }) }, ...(kind === 'cadastre' && areas), ...view },
    ]);
  image(got.map, 'map');
  image(got.photo);
  image(got.picture, 'cadastre');
  return out;
}
