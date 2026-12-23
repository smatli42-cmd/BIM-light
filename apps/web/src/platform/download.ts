// Stahování z povolených služeb (navrh-teren 3.1): jen adresy z pevného seznamu v jádře, bez cookies a bez adresy
// stránky, bez přesměrování, s limitem velikosti a času. Prohlížeč je tu jediné místo, kde se síť volá.
import { isAllowedUrl, type DownloadRequest } from '@bim-light/core';

const failed = (name: string, message: string) => Object.assign(new Error(message), { name });

/** Přečte odpověď po částech; nad limit skončí hned, nečeká na konec. */
async function readLimited(res: Response, max: number): Promise<Uint8Array> {
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      void reader.cancel();
      throw failed('SizeError', 'Odpověď je příliš velká');
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export async function download(
  { url, maxBytes, timeoutMs }: DownloadRequest,
  fetcher: typeof fetch = fetch,
): Promise<Uint8Array> {
  if (!isAllowedUrl(url)) throw failed('NotAllowedError', 'Adresa není mezi povolenými službami');
  const stop = new AbortController();
  // Limit platí na celou odpověď, i když služba začne posílat a pak se zasekne.
  const timer = setTimeout(() => stop.abort(), timeoutMs);
  try {
    const res = await fetcher(url, {
      signal: stop.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      cache: 'no-store',
    });
    if (!res.ok) throw failed('HttpError', `Služba vrátila stav ${res.status}`);
    return await readLimited(res, maxBytes);
  } catch (e) {
    throw stop.signal.aborted ? failed('TimeoutError', 'Vypršel čas') : e;
  } finally {
    clearTimeout(timer);
  }
}
