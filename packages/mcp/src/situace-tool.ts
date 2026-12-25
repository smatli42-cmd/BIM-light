// Nástroj mostu site_fetchBackdrops (navrh-situace kap. 7, etapy S1 a S2): stáhne z ČÚZK podklady výkresu kolem stavby
// a vloží je do situace stejnými příkazy jako okno Přidat podklady. Stahuje most, projekt mění příkazy jádra přes command_run – v souboru i v připojeném
// programu stejně. Adresy jsou pevný seznam v jádře, AI je nezadává.
import {
  boxAround,
  CuzkError,
  fetchAreas,
  fetchNetworkInfo,
  insideCz,
  fetchPart,
  isAllowedUrl,
  NETWORK_LAYERS,
  OUTSIDE,
  SHEET_PARTS,
  SITE_PART_NAMES,
  SITE_PARTS,
  SITE_SHEETS,
  storeCommands,
  type CadastreArea,
  type DownloadRequest,
  type FetchedParts,
  type JtskPoint,
  type SitePart,
  type SiteSheet,
  type ToolDescription,
} from '@bim-light/core';
import { error, text, type McpResult } from './result.ts';

export const SITUACE_TOOL = 'site.fetchBackdrops';
export const NETWORK_TOOL = 'site.networkInfo';
const DMVS = 'dmvs.cuzk.gov.cz';
const HOST = `ags.cuzk.gov.cz, services.cuzk.gov.cz a ${DMVS} (ČÚZK)`;

const partOption = (part: SitePart) => {
  const sheets = SITE_SHEETS.filter((s) => SHEET_PARTS[s.key].includes(part)).map((s) => s.key);
  const by =
    sheets.length === SITE_SHEETS.length ? 'ano' : sheets.length ? `ano u ${sheets.join(', ')}` : 'ne';
  return { type: 'boolean', description: `${SITE_PART_NAMES[part].toLocaleLowerCase('cs')} (výchozí ${by})` };
};

export const SITUACE_TOOLS: readonly ToolDescription[] = [
  {
    name: SITUACE_TOOL,
    description:
      `Stáhne podklady situace z internetu: dotaz jde jen na ${HOST} a odejde v něm jen výřez mapy v S-JTSK, žádný údaj ` +
      'o projektu ani uživateli. Výřez je kolem stavby (poloha projektu), nebo kolem center; velikost a jemnost podle ' +
      'výkresu sheet: c1 = širší vztahy 780 × 554 m, c2 = katastrální situace 195 × 138 m, c3 = koordinační situace ' +
      '113 × 80 m. Podle výkresu se vyberou i podklady (parcely, katastrální mapa v ostrých čarách, názvy ulic, letecký ' +
      'snímek, topografická mapa, polohopis a inženýrské sítě z digitální technické mapy), každý jde zapnout nebo vypnout. Uloží je do projektu a zapne v pohledu viewId ' +
      '(situace.create); vzhled výkresu pak nastaví situace.applyPreset. Území bez digitální mapy vrátí u cadastre důvod: ' +
      'nabídni uživateli obrázek mapy (picture: true). dryRun: true jen řekne, co a kam by odešlo. Když jedna služba ' +
      'neodpoví, ostatní podklady zůstanou. Vlastníky nestahuje. Sítě jsou jen orientační obrázek: vždy ' +
      'uživateli řekni, že nenahrazují vyjádření správců ani vytyčení. none = druhy, které v mapě nejsou; síť tam přesto být může.',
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
        ...Object.fromEntries(SITE_PARTS.map((p) => [p, partOption(p)])),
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
  {
    name: NETWORK_TOOL,
    description:
      `Zeptá se digitální technické mapy (${DMVS}), jaké sítě vedou v bodě at: druh, správce, způsob pořízení, materiál a ` +
      'den vložení do mapy. Odejde jen bod v S-JTSK. Údaj je orientační, nenahrazuje vyjádření správce. Projekt nemění.',
    inputSchema: {
      type: 'object',
      properties: {
        at: { type: 'array', items: { type: 'number' }, description: 'bod [východ, sever] v m S-JTSK (záporné)' },
      },
      required: ['at'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [{ at: [-741713.7, -1043953.8] }],
  }, // prettier-ignore
];

/** Stažení v mostu: stejná pravidla jako v prohlížeči (jen povolené adresy, bez přesměrování, limit času). */
export async function download(r: DownloadRequest): Promise<Uint8Array> {
  if (!isAllowedUrl(r.url)) throw new Error('Adresa není mezi povolenými službami');
  const res = await fetch(r.url, { redirect: 'error', signal: AbortSignal.timeout(r.timeoutMs) });
  if (!res.ok) throw new Error(`Služba vrátila stav ${res.status}`);
  if (Number(res.headers.get('content-length') ?? 0) > r.maxBytes) throw new Error('Odpověď je příliš velká');
  return new Uint8Array(await res.arrayBuffer());
}

export type Run = (name: string, args: Record<string, unknown>) => Promise<McpResult>;

/** Odpověď command_run jako data; chyba příkazu letí jako výjimka s jejím textem. */
export async function call<T>(run: Run, name: string, args: Record<string, unknown>): Promise<T> {
  const r = await run(name, args);
  const t = r.content.find((c) => c.type === 'text');
  const data = JSON.parse(t?.type === 'text' ? t.text : 'null') as T & { error?: { message: string } };
  if (r.isError) throw new CuzkError(data?.error?.message ?? 'Příkaz se nepovedl');
  return data;
}

/** Výsledek, nebo důvod, proč podklad chybí. */
const attempt = async <T>(what: () => Promise<T>): Promise<T | { error: string }> => {
  try {
    return await what();
  } catch (e) {
    if (e instanceof CuzkError) return { error: e.message };
    throw e;
  }
};

/** Co se podařilo, čísly pro AI. */
function summary(part: SitePart, got: FetchedParts): Record<string, unknown> {
  if (part === 'parcels') return { count: got.parcels?.length };
  if (part === 'cadastre')
    return {
      lines: got.cadastre?.lines.length,
      marks: got.cadastre?.marks.length,
      dated: got.cadastre?.dated,
    };
  if (part === 'names') return { streets: got.names?.streets.length, addresses: got.names?.addresses.length };
  if (part === 'networks')
    return {
      layers: Object.keys(got.networks ?? {}),
      none: got.noNetworks,
      warning: 'orientační, nenahrazují vyjádření správců',
    };
  return { kB: Math.round((got[part]?.length ?? 0) / 1024) }; // prettier-ignore
}

type Result = FetchedParts | { readonly error: string };
const failed = (r: Result): r is { readonly error: string } => 'error' in r;

const isPoint = (v: unknown): v is JtskPoint =>
  Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number');

interface Order {
  readonly parts: readonly SitePart[];
  readonly sheet: SiteSheet;
  readonly box: ReturnType<typeof boxAround>;
  readonly viewId: string | undefined;
}

/** Dnešní den v místním čase (RRRR-MM-DD). */
export function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** Stáhne podklady a uloží je; výpadek jedné služby ostatní nezahodí. Jedno stažení = jeden krok Zpět. */
async function fetchAll(run: Run, inBatch: InBatch, { parts, sheet, box, viewId }: Order) {
  const net = { download };
  const day = today();
  const mapped = parts.some((p) => p === 'parcels' || p === 'cadastre' || p === 'picture');
  const known = mapped ? await attempt(() => fetchAreas(net, box)) : [];
  const areas = Array.isArray(known) ? (known as CadastreArea[]) : undefined;
  const order = { box, sheet, size: sheet, ...(areas && { areas }) };
  const got = await Promise.all(
    parts.map(async (p): Promise<[SitePart, Result]> => [p, await attempt(() => fetchPart(net, p, order))]),
  );
  return inBatch(async () => {
    const out: Record<string, unknown> = {};
    for (const [part, r] of got) {
      if (failed(r)) {
        out[part] = r;
        continue;
      }
      out[part] = await attempt(async () => {
        const all = { ...r, ...(areas && { areas }) };
        for (const [name, params] of storeCommands(all, box, day, viewId))
          await call(run, name, { ...params });
        return summary(part, r);
      });
    }
    return out;
  });
}

/** Zápisy `write` jako jeden krok Zpět; uvnitř dávky, kterou otevřela AI, se k ní jen přidají. */
export type InBatch = <T>(write: () => Promise<T>) => Promise<T>;

export async function fetchBackdrops(
  args: Record<string, unknown>,
  run: Run,
  inBatch: InBatch,
): Promise<McpResult> {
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
    const parts = SITE_PARTS.filter((p) => args[p] ?? SHEET_PARTS[sheet.key].includes(p));
    const sent = { to: HOST, sent: 'jen výřez mapy', box, parts };
    if (args['dryRun'] === true) return { content: [text({ dryRun: true, ...sent })] };
    const viewId = typeof args['viewId'] === 'string' ? args['viewId'] : undefined;
    return { content: [text({ ...sent, ...(await fetchAll(run, inBatch, { parts, sheet, box, viewId })) })] };
  } catch (e) {
    if (e instanceof CuzkError) return error('invalid', e.message);
    throw e;
  }
}

/** Údaje o síti v bodě: totéž co klik na síť v okně Situace. */
export async function networkInfo(args: Record<string, unknown>): Promise<McpResult> {
  const { at } = args;
  if (!isPoint(at)) return error('invalid', 'at musí být [východ, sever] v m S-JTSK');
  if (!insideCz(...at)) return error('invalid', OUTSIDE);
  const found = await attempt(() => fetchNetworkInfo({ download }, at, NETWORK_LAYERS));
  if (!Array.isArray(found)) return error('invalid', (found as { error: string }).error);
  return {
    content: [text({ to: DMVS, at, networks: found, note: 'Orientační údaj, ověř u správce sítě.' })],
  };
}
