// Nástroj mostu site_fetchBackdrops (navrh-situace kap. 7, etapa S1): stáhne z ČÚZK parcely a letecký snímek kolem stavby
// a vloží je do situace. Stahuje most, projekt mění příkazy jádra přes command_run – v souboru i v připojeném
// programu stejně. Adresy jsou pevný seznam v jádře, AI je nezadává.
import {
  boxAround,
  CuzkError,
  fetchPhoto,
  fetchSiteParcels,
  isAllowedUrl,
  photoSize,
  SITE_SHEETS,
  type DownloadRequest,
  type JtskBox,
  type JtskPoint,
  type SiteSheet,
  type ToolDescription,
} from '@bim-light/core';
import { error, text, type McpResult } from './result.ts';

export const SITUACE_TOOL = 'site.fetchBackdrops';
const HOST = 'ags.cuzk.gov.cz (ČÚZK)';

export const SITUACE_TOOLS: readonly ToolDescription[] = [
  {
    name: SITUACE_TOOL,
    description:
      `Stáhne podklady situace z internetu: dotaz jde jen na ${HOST} a odejde v něm jen výřez mapy v S-JTSK, žádný údaj ` +
      'o projektu ani uživateli. Výřez je kolem stavby (poloha projektu), nebo kolem center; velikost a jemnost podle ' +
      'výkresu sheet: c1 = širší vztahy 780 × 554 m, c2 = katastrální situace 195 × 138 m, c3 = koordinační situace ' +
      '113 × 80 m. Parcely uloží do projektu, snímek přidá a zapne v pohledu viewId (situace.create). dryRun: true jen ' +
      'řekne, co a kam by odešlo. Když jedna služba neodpoví, druhý podklad zůstane.',
    inputSchema: {
      type: 'object',
      properties: {
        sheet: { type: 'string', enum: SITE_SHEETS.map((s) => s.key), description: 'pro který výkres' },
        viewId: { type: 'string', description: 'pohled Situace, ve kterém se podklady zapnou' },
        center: {
          type: 'array',
          items: { type: 'number' },
          description: 'střed výřezu [východ, sever] v m S-JTSK (záporné); chybí = střed stavby',
        },
        parcels: { type: 'boolean', description: 'parcely a čísla (výchozí ano)' },
        photo: { type: 'boolean', description: 'letecký snímek (výchozí ano)' },
        dryRun: { type: 'boolean', description: 'nic nestahovat, jen říct, kam se dotaz pošle' },
      },
      required: ['sheet'],
      additionalProperties: false,
    },
    readOnly: false,
    examples: [
      { sheet: 'c2', viewId: 'VIEW_ID', dryRun: true },
      { sheet: 'c3', viewId: 'VIEW_ID' },
    ],
  },
];

/** Stažení v mostu: stejná pravidla jako v prohlížeči (jen povolené adresy, bez přesměrování, limit času). */
async function download(r: DownloadRequest): Promise<Uint8Array> {
  if (!isAllowedUrl(r.url)) throw new Error('Adresa není mezi povolenými službami');
  const res = await fetch(r.url, { redirect: 'error', signal: AbortSignal.timeout(r.timeoutMs) });
  if (!res.ok) throw new Error(`Služba vrátila stav ${res.status}`);
  if (Number(res.headers.get('content-length') ?? 0) > r.maxBytes) throw new Error('Odpověď je příliš velká');
  return new Uint8Array(await res.arrayBuffer());
}

type Run = (name: string, args: Record<string, unknown>) => Promise<McpResult>;

/** Odpověď command_run jako data; chyba příkazu letí jako výjimka s jejím textem. */
async function call<T>(run: Run, name: string, args: Record<string, unknown>): Promise<T> {
  const r = await run(name, args);
  const t = r.content.find((c) => c.type === 'text');
  const data = JSON.parse(t?.type === 'text' ? t.text : 'null') as T & { error?: { message: string } };
  if (r.isError) throw new CuzkError(data?.error?.message ?? 'Příkaz se nepovedl');
  return data;
}

/** Jeden podklad: výsledek, nebo důvod, proč chybí. */
const attempt = async (what: () => Promise<Record<string, unknown>>): Promise<Record<string, unknown>> => {
  try {
    return await what();
  } catch (e) {
    if (e instanceof CuzkError) return { error: e.message };
    throw e;
  }
};

async function parcels(run: Run, box: JtskBox, fetched: string) {
  const got = await fetchSiteParcels({ download }, box);
  await call(run, 'site.setParcels', { parcels: got.parcels.map((p) => ({ ...p, fetched })), box });
  return { count: got.parcels.length, numbersFromCadastre: got.labels };
}

async function photo(run: Run, box: JtskBox, s: SiteSheet, fetched: string, viewId: unknown) {
  const data = await fetchPhoto({ download }, box, photoSize(s));
  const image = { box, data, origin: 'cuzk', fetched };
  await call(run, 'site.addBackdrop', { image, ...(typeof viewId === 'string' && { viewId }) });
  return { kB: Math.round(data.length / 1024), metresPerPoint: s.pixel };
}

const isPoint = (v: unknown): v is JtskPoint =>
  Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number');

export async function fetchBackdrops(args: Record<string, unknown>, run: Run): Promise<McpResult> {
  const sheet = SITE_SHEETS.find((s) => s.key === args['sheet']);
  if (!sheet) return error('invalid', 'sheet musí být c1, c2 nebo c3');
  if (args['center'] !== undefined && !isPoint(args['center']))
    return error('invalid', 'center musí být [východ, sever] v m S-JTSK');
  try {
    const known = await call<{ center: JtskPoint | null }>(run, 'site.sources', {});
    const center = (args['center'] as JtskPoint | undefined) ?? known.center;
    if (!center)
      return error('invalid', 'Projekt nemá polohu v S-JTSK (project.setGeoreference) – nebo zadej center');
    const box = boxAround(center, sheet);
    const want = { parcels: args['parcels'] !== false, photo: args['photo'] !== false };
    const sent = { to: HOST, sent: 'jen výřez mapy', box, ...want };
    if (args['dryRun'] === true) return { content: [text({ dryRun: true, ...sent })] };
    const now = new Date();
    const day = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
    // Stahuje se po sobě: výpadek jedné služby druhý podklad nezahodí a zápisy jdou v daném pořadí.
    const out = {
      ...sent,
      parcels: want.parcels ? await attempt(() => parcels(run, box, day)) : null,
      photo: want.photo ? await attempt(() => photo(run, box, sheet, day, args['viewId'])) : null,
    };
    return { content: [text(out)] };
  } catch (e) {
    if (e instanceof CuzkError) return error('invalid', e.message);
    throw e;
  }
}
