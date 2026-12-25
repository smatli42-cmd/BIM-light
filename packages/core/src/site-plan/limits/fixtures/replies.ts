// Uložené skutečné odpovědi služeb z 25. 12. 2026 (jen údaje, které program čte): Riegrovy sady s pozemkem 2281/99 a
// břeh Vltavy na Kampě. Služby se v testech nikdy nevolají.
import type { DownloadRequest } from '../../../persistence/platform.ts';
import { asBytes } from '../../../terrain/cuzk/fixtures/replies.ts';
import type { JtskPoint } from '../../../terrain/types.ts';
import type { AskedPlace } from '../place.ts';
import { ASKS, type Ask } from '../services.ts';
import text from './odpovedi.json?raw';

type Place = 'riegrovy' | 'kampa';
const saved = JSON.parse(text) as Record<Place, Record<string, unknown>>;

const square = ([e, n]: JtskPoint, half: number) => [
  [[e - half, n - half], [e + half, n - half], [e + half, n + half], [e - half, n + half]] as const,
]; // prettier-ignore
const at = (label: string, center: JtskPoint): AskedPlace => ({
  label,
  at: center,
  rings: square(center, 12),
});

export const PLACES: Readonly<Record<Place, AskedPlace>> = {
  riegrovy: at('Riegrovy sady', [-741_694.91, -1_043_966.31]),
  kampa: at('Kampa', [-743_808.6, -1_043_300.9]),
};

/** Dotaz, na který adresa patří. */
export function askOf(url: string): string {
  const hit = Object.entries(ASKS).find(
    ([, a]: [string, Ask]) => url.startsWith(`${a.layer}/query?`) && url.includes('distance=') === !!a.around,
  );
  if (!hit) throw new Error(`neznámá adresa ${url}`);
  return hit[0];
}

/** Síť s uloženými odpověďmi místa; `broken` změní odpověď na jednu adresu (výjimka = výpadek). */
export function limitsNet(place: Place, broken?: (url: string) => unknown) {
  const asked: string[] = [];
  const download = ({ url }: DownloadRequest): Promise<Uint8Array> => {
    asked.push(url);
    try {
      return Promise.resolve(asBytes(broken?.(url) ?? saved[place][askOf(url)]));
    } catch (e) {
      return Promise.reject(e as Error);
    }
  };
  return { download, asked };
}
