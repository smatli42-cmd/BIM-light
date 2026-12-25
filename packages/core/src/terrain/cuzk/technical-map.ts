// Digitální technická mapa (navrh-situace 4.1): sítě po druzích a polohopis jako průhledné obrázky a údaje o síti v místě
// kliku. Čáry služba nedává. Pravidla sítě jsou v client.ts; projekt se tu nemění.
import { toBase64 } from '../base64.ts';
import { blankPng, pngSize } from '../png.ts';
import { NETWORK_LAYERS, type JtskBox, type JtskPoint, type NetworkLayer } from '../types.ts';
import { utf8 } from './replies.ts';
import { get, MB, type Net } from './client.ts';
import { CuzkError } from './error.ts';
import { networkImageUrl, networkInfoUrl, surveyImageUrl } from './urls.ts';

type Pixels = { readonly w: number; readonly h: number };

const fetchPng = (net: Net, url: string, want: Pixels, name: string) =>
  get(net, url, 6 * MB, (bytes) => {
    const size = pngSize(bytes);
    if (size?.w !== want.w || size.h !== want.h) throw new CuzkError(`${name} v nečekaném tvaru.`);
    return { data: `data:image/png;base64,${toBase64(bytes)}`, bytes };
  });

/** Polohopis technické mapy (ploty, zdi, obrubníky, stromy) jako `data:` adresa PNG. */
export const fetchSurvey = async (net: Net, box: JtskBox, px: Pixels): Promise<string> =>
  (await fetchPng(net, surveyImageUrl(box, px), px, 'Polohopis přišel')).data;

/** Jeden druh sítí jako `data:` adresa PNG; prázdný obrázek je chyba, uloženou síť nahradit nesmí. */
export const fetchNetwork = async (
  net: Net,
  box: JtskBox,
  px: Pixels,
  layer: NetworkLayer,
): Promise<string> => {
  const { data, bytes } = await fetchPng(net, networkImageUrl(box, px, layer), px, 'Sítě přišly');
  if (blankPng(bytes)) throw new CuzkError('Technická mapa teď tenhle druh sítě ve výřezu nemá.');
  return data;
};

export interface Networks {
  readonly layers: Partial<Record<NetworkLayer, string>>;
  /** Druhy, které technická mapa ve výřezu nemá; neznamená to, že tam síť není. */
  readonly empty: readonly NetworkLayer[];
}

/** Všechny druhy sítí. Když jeden nepřijde, nepřijde nic: neúplné sítě by vypadaly jako úplné. */
export async function fetchNetworks(net: Net, box: JtskBox, px: Pixels): Promise<Networks> {
  const all = await Promise.all(
    NETWORK_LAYERS.map(async (layer) => {
      const { data, bytes } = await fetchPng(net, networkImageUrl(box, px, layer), px, 'Sítě přišly');
      return { layer, data, blank: blankPng(bytes) };
    }),
  );
  return {
    layers: Object.fromEntries(all.filter((x) => !x.blank).map((x) => [x.layer, x.data])),
    empty: all.filter((x) => x.blank).map((x) => x.layer),
  };
}

/** Údaj o síti v místě kliku. */
export interface NetworkInfo {
  /** „Trasa stokové sítě“ */
  readonly title: string;
  readonly manager: string | null;
  /** Způsob pořízení: „přibližným zákresem“. */
  readonly method: string | null;
  readonly incomplete: boolean;
  readonly material: string | null;
  /** Den vložení do mapy RRRR-MM-DD. */
  readonly added: string | null;
}

const words = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Odpověď služby na dotaz v místě; stejné údaje jen jednou. */
export function readNetworkInfo(b: Uint8Array): NetworkInfo[] {
  let list: unknown;
  try {
    list = (JSON.parse(utf8(b)) as { features?: unknown } | null)?.features;
  } catch {
    list = null;
  }
  if (!Array.isArray(list)) throw new CuzkError('Údaje o síti přišly v nečekaném tvaru.');
  const out = (list as readonly { properties?: Readonly<Record<string, unknown>> | null }[]).map((f): NetworkInfo => {
    const p = f?.properties ?? {};
    const added = words(p['datumvkladu'])?.slice(0, 10) ?? null;
    return {
      title: words(p['objektovytypnazev']) ?? 'Síť',
      manager: words(p['nazevspravce']),
      method: words(p['zpusobporizeniti']),
      incomplete: p['neuplnadata'] === true,
      material: words(p['material']),
      added: added && /^\d{4}-\d{2}-\d{2}$/.test(added) ? added : null,
    };
  }); // prettier-ignore
  return [...new Map(out.map((x) => [JSON.stringify(x), x])).values()];
}

/** Zeptá se technické mapy, co je v bodě `at` (m S-JTSK) za síť; nic = prázdný seznam. */
export const fetchNetworkInfo = (
  net: Net,
  at: JtskPoint,
  layers: readonly NetworkLayer[],
): Promise<NetworkInfo[]> => get(net, networkInfoUrl(at, layers), MB, readNetworkInfo);
