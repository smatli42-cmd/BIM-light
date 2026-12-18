// Nástroje čtení výkresu PDF (navrh-pdf-podklad 5, etapa PM1): pdf_open, pdf_query, pdf_render. Jen čtou –
// model ani soubor nemění; běží v mostu (pdf.js je knihovna pro Node), čištění a oblasti počítá jádro
// (ref-sheet). Bez přepínače ?flags= – jsou to nástroje mostu, ne funkce programu (Rozhodl Code 12).
import {
  checkRect,
  queryItems,
  refItemBox,
  RefQueryError,
  sheetSummary,
  type RefItemKind,
  type JsonSchema,
  type RefRect,
  type ToolDescription,
} from '@bim-light/core';
import { FileError } from '../files.ts';
import { error, text, type McpResult } from '../result.ts';
import { renderRegion } from './render.ts';
import { Sheets, type OpenSheet } from './sheets.ts';

const RECT: JsonSchema = {
  type: 'object',
  description: 'obdélník v mm papíru, y nahoru, počátek vlevo dole',
  properties: {
    x0: { type: 'number' },
    y0: { type: 'number' },
    x1: { type: 'number' },
    y1: { type: 'number' },
  },
  required: ['x0', 'y0', 'x1', 'y1'],
  additionalProperties: false,
};
const SHEET: JsonSchema = { type: 'string', description: 'id listu z pdf_open' };
const STR_LIST = (d: string): JsonSchema => ({ type: 'array', items: { type: 'string' }, description: d });

export const PDF_TOOLS: readonly ToolDescription[] = [
  {
    name: 'pdf.open',
    description:
      'Otevře stránku výkresu PDF a vrátí, co na ní je: id listu, hladiny (jméno, role, počty, barvy; PDF bez ' +
      'hladin = hladiny „barva #rrggbb“), barvy, oblasti R1… (půdorys, pohled, řez, razítko – obdélník a nadpis), ' +
      'texty razítka, počty druhů a zprávu čištění (duplicity, spojené čáry, oblouky a kružnice složené z křivek, ' +
      'rozsekané čárkované čáry). Souřadnice jsou mm papíru (y nahoru); měřítko řekne nadpis oblasti nebo razítko. ' +
      'Než podle výkresu stavíš, ukaž uživateli tabulku „co jsem přečetl“; nejasné se ptej. Stejný soubor = stejné ' +
      'id, změněný soubor = nové. warnings: PDF bez vektorů (sken) – zbývá pdf_render.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'úplná cesta k souboru .pdf' },
        page: { type: 'integer', minimum: 1, description: 'stránka (výchozí 1)' },
        clean: {
          type: 'object',
          description: 'vypnutí kroků čištění (výchozí vše zapnuté); tol = tolerance v mm (0,05)',
          properties: {
            tol: { type: 'number' },
            duplicates: { type: 'boolean' },
            merge: { type: 'boolean' },
            arcs: { type: 'boolean' },
            dashes: { type: 'boolean' },
            join: { type: 'boolean' },
          },
          additionalProperties: false,
        },
      },
      required: ['path'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [
      { path: 'D:/podklady/pult.pdf' },
      { path: 'D:/podklady/pult.pdf', page: 2, clean: { join: false } },
    ],
  },
  {
    name: 'pdf.query',
    description:
      'Vybere položky listu (čára, oblouk, kružnice, lomená čára s oblouky, křivka, výplň, text) podle oblasti, ' +
      'hladin, barev, druhů a obdélníku; filtry se sčítají (a zároveň). Položka nese id, hladinu, barvu, tloušťku ' +
      'v mm, čárkování a tvar v mm papíru (lomená: points, bulges a arcs = střed a poloměr oblouků). Odpověď je ' +
      'stránkovaná: cursor z výsledku pošli znovu pro další stránku (total = počet všech).',
    inputSchema: {
      type: 'object',
      properties: {
        sheet: SHEET,
        region: { type: 'string', description: 'oblast z pdf_open (R1…)' },
        layers: STR_LIST('jména hladin'),
        colors: STR_LIST('barvy #rrggbb'),
        kinds: STR_LIST('druhy: line, arc, circle, polyline, curve, fill, text'),
        bbox: RECT,
        limit: { type: 'integer', minimum: 1, maximum: 200, description: 'nejvýš položek na stránku (200)' },
        cursor: { type: 'string', description: 'pokračování z minulé odpovědi' },
      },
      required: ['sheet'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [
      { sheet: 'pdf-1a2b3c4d5e', region: 'R1', layers: ['NABYTEK'] },
      { sheet: 'pdf-1a2b3c4d5e', colors: ['#0000ff'], kinds: ['polyline', 'arc'], cursor: '200' },
    ],
  },
  {
    name: 'pdf.render',
    description:
      'Obrázek části listu (PNG, delší strana nejvýš maxPx = 1600): oblast (region) nebo obdélník (bbox), bez nich ' +
      'celá stránka. highlight = id položek z pdf_query, zvýrazní je červeným rámečkem. Pro kontrolu, co čteš, ' +
      'a pro PDF bez vektorů. pxPerMm převede pixely obrázku na mm papíru.',
    inputSchema: {
      type: 'object',
      properties: {
        sheet: SHEET,
        region: { type: 'string', description: 'oblast z pdf_open (R1…)' },
        bbox: RECT,
        highlight: { type: 'array', items: { type: 'integer' }, description: 'id položek ke zvýraznění' },
        maxPx: { type: 'integer', minimum: 200, maximum: 4000, description: 'delší strana obrázku v px' },
      },
      required: ['sheet'],
      additionalProperties: false,
    },
    readOnly: true,
    examples: [
      { sheet: 'pdf-1a2b3c4d5e', region: 'R1' },
      { sheet: 'pdf-1a2b3c4d5e', bbox: { x0: 30, y0: 170, x1: 160, y1: 260 }, highlight: [12, 14] },
    ],
  },
];

export const PDF_TOOL_NAMES: ReadonlySet<string> = new Set(PDF_TOOLS.map((t) => t.name));

/** Spustí nástroj pdf.*; chyby souboru a dotazu vrací jako { ok: false, error } s nápovědou. */
export async function pdfTool(
  sheets: Sheets,
  name: string,
  args: Record<string, unknown>,
): Promise<McpResult> {
  try {
    if (name === 'pdf.open') return await open(sheets, args);
    const s = sheets.get(String(args['sheet'] ?? ''));
    if (!s)
      return error(
        'no-sheet',
        `List ${String(args['sheet'])} není otevřený – nejdřív pdf_open s cestou k PDF.`,
      );
    if (name === 'pdf.query') return query(s, args);
    if (name === 'pdf.render') return await render(s, args);
    return error('unknown-tool', `Nástroj ${name} neexistuje`);
  } catch (e) {
    if (e instanceof FileError) return error('file', e.message);
    if (e instanceof RefQueryError) return error('query', e.message);
    throw e;
  }
}

async function open(sheets: Sheets, args: Record<string, unknown>): Promise<McpResult> {
  const page = args['page'] === undefined ? 1 : Number(args['page']);
  const s = await sheets.load(
    String(args['path'] ?? ''),
    page,
    (args['clean'] ?? {}) as Record<string, never>,
  );
  const summary = sheetSummary(s.sheet, s.regions);
  return {
    content: [
      text({ ok: true, sheet: s.id, page: s.page, pages: s.pages, producer: s.producer, ...summary }),
    ],
  };
}

function query(s: OpenSheet, args: Record<string, unknown>): McpResult {
  const r = queryItems(s.sheet, s.regions, {
    ...(typeof args['region'] === 'string' ? { region: args['region'] } : {}),
    ...(Array.isArray(args['layers']) ? { layers: args['layers'] as string[] } : {}),
    ...(Array.isArray(args['colors']) ? { colors: args['colors'] as string[] } : {}),
    ...(Array.isArray(args['kinds']) ? { kinds: args['kinds'] as RefItemKind[] } : {}),
    ...(args['bbox'] !== undefined ? { bbox: args['bbox'] as RefRect } : {}),
    ...(typeof args['limit'] === 'number' ? { limit: args['limit'] } : {}),
    ...(typeof args['cursor'] === 'string' ? { cursor: args['cursor'] } : {}),
  });
  return { content: [text({ ok: true, sheet: s.id, ...r })] };
}

async function render(s: OpenSheet, args: Record<string, unknown>): Promise<McpResult> {
  const region =
    typeof args['region'] === 'string' ? s.regions.find((r) => r.id === args['region']) : undefined;
  if (args['region'] !== undefined && !region)
    throw new RefQueryError(
      `Oblast ${String(args['region'])} neexistuje, list má ${s.regions.map((r) => r.id).join(', ') || 'žádné oblasti'}.`,
    );
  const ids = new Set(Array.isArray(args['highlight']) ? (args['highlight'] as number[]) : []);
  const highlight = s.sheet.items.filter((it) => ids.has(it.id)).map(refItemBox);
  const rect = region?.rect ?? (args['bbox'] === undefined ? undefined : checkRect(args['bbox']));
  const img = await renderRegion(s.doc, {
    page: s.page,
    ...(rect ? { rect } : {}),
    highlight,
    ...(typeof args['maxPx'] === 'number' ? { maxPx: args['maxPx'] } : {}),
  });
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const caption = {
    ok: true,
    sheet: s.id,
    width: img.width,
    height: img.height,
    pxPerMm: Math.round(img.pxPerMm * 1000) / 1000,
    rect: { x0: r1(img.rect.x0), y0: r1(img.rect.y0), x1: r1(img.rect.x1), y1: r1(img.rect.y1) },
    highlighted: highlight.length,
  };
  return {
    content: [
      { type: 'image', data: Buffer.from(img.png).toString('base64'), mimeType: 'image/png' },
      text(caption),
    ],
  };
}
