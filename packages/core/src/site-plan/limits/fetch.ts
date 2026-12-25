// Zjištění ochran a omezení z veřejných služeb. Každý řádek se ptá sám, takže výpadek jedné služby ostatní nezdrží ani
// nepokazí. Do sítě jde až zavolání `fetchLimits`, projekt změní teprve příkaz `site.setLimits`.
import { CuzkError } from '../../terrain/cuzk/error.ts';
import { get, MB, type Net } from '../../terrain/cuzk/client.ts';
import { readJson } from './read.ts';
import { LIMIT_ANSWERS, LIMIT_ASKS, type Reply } from './answers.ts';
import { askedRings } from './outline.ts';
import type { AskedPlace } from './place.ts';
import { askUrl, type AskKey } from './services.ts';
import { LIMIT_KINDS, type LimitRow } from './types.ts';

export const NO_ANSWER = 'Žádná služba neodpověděla. Zkontroluj připojení k internetu a zkus to znovu.';

export interface FetchedLimits {
  readonly rows: readonly LimitRow[];
}

/** Zeptá se služeb na místo; `onRow` dostává řádky, jak přicházejí. Neodpoví-li nikdo, skončí chybou. */
export async function fetchLimits(
  net: Net,
  place: AskedPlace,
  day: string,
  onRow?: (row: LimitRow) => void,
): Promise<FetchedLimits> {
  if (!net.download) throw new CuzkError('Stahování tady nejde, otevři program v prohlížeči.');
  const rings = askedRings(place.rings);
  let heard = 0;
  const ask = (key: AskKey): Promise<Reply | null> =>
    get(net, askUrl(key, rings), MB, readJson).then(
      (r) => {
        heard++;
        return r;
      },
      () => null,
    );
  const rows = await Promise.all(
    LIMIT_KINDS.map(async (kind): Promise<LimitRow> => {
      const got = new Map(await Promise.all(LIMIT_ASKS[kind].map(async (k) => [k, await ask(k)] as const)));
      const row = { kind, ...LIMIT_ANSWERS[kind]((k) => got.get(k) ?? null, place.at), checked: day, origin: 'service' } as const; // prettier-ignore
      onRow?.(row);
      return row;
    }),
  );
  if (!heard) throw new CuzkError(NO_ANSWER);
  return { rows };
}
