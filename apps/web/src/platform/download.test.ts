import { describe, expect, it, vi } from 'vitest';
import { download } from './download.ts';

const URL_OK = 'https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO/MapServer/export?f=image';
const ask = (over = {}) => ({ url: URL_OK, maxBytes: 10, timeoutMs: 1000, ...over });

describe('navrh-teren 3.1: síť jen na povolené služby', () => {
  it('cizí adresa se vůbec nezavolá', async () => {
    const f = vi.fn();
    await expect(download(ask({ url: 'https://zlo.cz/' }), f)).rejects.toMatchObject({
      name: 'NotAllowedError',
    });
    expect(f).not.toHaveBeenCalled();
  });

  it('dotaz jde bez cookies, bez adresy stránky a bez přesměrování', async () => {
    const f = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    await expect(download(ask(), f)).resolves.toEqual(new Uint8Array([1, 2, 3]));
    const init = (f.mock.calls as unknown as [string, RequestInit][])[0]![1];
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
  });

  it('velká odpověď, chybový stav a zaseknutá služba skončí chybou', async () => {
    await expect(download(ask(), async () => new Response(new Uint8Array(11)))).rejects.toMatchObject({ name: 'SizeError' }); // prettier-ignore
    await expect(download(ask(), async () => new Response('x', { status: 503 }))).rejects.toMatchObject({ name: 'HttpError' }); // prettier-ignore
    const stuck: typeof fetch = (_, init) =>
      new Promise((_, no) => init?.signal?.addEventListener('abort', () => no(new Error('abort'))));
    await expect(download(ask({ timeoutMs: 5 }), stuck)).rejects.toMatchObject({ name: 'TimeoutError' });
  });
});
