// Stažení podkladů situace z ČÚZK (navrh-situace 3.2 a 3.3): katastrální mapa území, názvy ulic a adresy, topografická
// mapa a obrázek katastrální mapy. Pravidla sítě jsou v client.ts; projekt se tu nemění.
import type { CadastreArea, CadastreMap, JtskBox, SiteNames } from '../types.ts';
import { fetchJpeg, get, MB, type Net } from './client.ts';
import { readCadastreDxf, type MapDrawing } from './dxf-map.ts';
import { CuzkError } from './error.ts';
import { unzipFirst } from './inflate.ts';
import { readAddresses, readAreas, readBuildings, readStreets } from './map-replies.ts';
import {
  addressesUrl,
  areasUrl,
  buildingsUrl,
  cadastreDxfUrl,
  cadastreImageUrl,
  streetsUrl,
  topoUrl,
} from './urls.ts';

/** Území s digitální mapou, která jeden výřez potká; víc by znamenalo výřez celé obce. */
const MAX_AREAS = 4;

export const fetchAreas = (net: Net, box: JtskBox): Promise<CadastreArea[]> =>
  get(net, areasUrl(box), MB, readAreas);

/** Proč tu katastrální mapa nemůže být ostrá (bod 6 návrhu); digitální mapa všude null. */
export function noDigitalMap(areas: readonly CadastreArea[]): string | null {
  const names = areas.filter((a) => !a.digital).map((a) => a.name);
  if (!names.length) return null;
  const where = names.length > 1 ? `Území ${names.join(', ')} nemají` : `Území ${names[0]} nemá`;
  return `${where} digitální katastrální mapu, katastr ji vede jen jako obrázek.`;
}

type Drawn = Pick<CadastreMap, 'lines' | 'marks' | 'symbols' | 'buildings' | 'dated'>;

/** Kresba katastrální mapy ve výřezu: soubory všech jeho digitálních území a budovy z RÚIAN. */
export async function fetchCadastre(net: Net, box: JtskBox, areas: readonly CadastreArea[]): Promise<Drawn> {
  const list = areas.filter((a) => a.digital);
  if (!list.length) throw new CuzkError(noDigitalMap(areas) ?? 'Katastrální mapa tu není.');
  if (list.length > MAX_AREAS) throw new CuzkError('Výřez zasahuje do příliš mnoha území, zmenši ho.');
  const buildings = await get(net, buildingsUrl(box), 12 * MB, readBuildings);
  const parts: (MapDrawing & { dated: string })[] = [];
  // Po jednom: rozbalené území má desítky MB.
  for (const a of list) {
    const file = await get(net, cadastreDxfUrl(a.code), 24 * MB, unzipFirst);
    parts.push({ ...readCadastreDxf(file.bytes, box), dated: file.dated });
  }
  const dated = parts.map((p) => p.dated).sort()[0];
  return {
    lines: parts.flatMap((p) => p.lines),
    marks: parts.flatMap((p) => p.marks),
    symbols: Object.assign({}, ...parts.map((p) => p.symbols)) as MapDrawing['symbols'],
    buildings,
    ...(dated && { dated }),
  };
}

/** Názvy ulic a adresy výřezu. */
export async function fetchNames(net: Net, box: JtskBox): Promise<Pick<SiteNames, 'streets' | 'addresses'>> {
  const [streets, addresses] = await Promise.all([
    get(net, streetsUrl(box), 4 * MB, (b) => readStreets(b, box)),
    get(net, addressesUrl(box), 4 * MB, readAddresses),
  ]);
  return { streets, addresses };
}

type Pixels = { readonly w: number; readonly h: number };

/** Základní topografická mapa výřezu jako `data:` adresa JPEG. */
export const fetchTopo = (net: Net, box: JtskBox, px: Pixels): Promise<string> =>
  fetchJpeg(net, topoUrl(box, px), px, 'Topografická mapa přišla');

/** Obrázek katastrální mapy pro území bez digitální mapy. */
export const fetchCadastreImage = (net: Net, box: JtskBox, px: Pixels): Promise<string> =>
  fetchJpeg(net, cadastreImageUrl(box, px), px, 'Obrázek katastrální mapy přišel');
