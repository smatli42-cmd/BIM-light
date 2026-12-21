// Nástroje čtení výkresu PDF (navrh-pdf-podklad 5, PM1–PM3): pdf_open, pdf_query, pdf_dims, pdf_render,
// pdf_outlines, pdf_facts, pdf_compare (PM4). Jen čtou –
// model ani soubor nemění; běží v mostu (pdf.js je knihovna pro Node), čištění a oblasti počítá jádro
// (ref-sheet). Bez přepínače ?flags= – jsou to nástroje mostu, ne funkce programu (Rozhodl Code 12).
import {
  checkRect,
  queryItems,
  refItemBox,
  RefQueryError,
  sheetSummary,
  type RefFrame,
  type RefItemKind,
  type RefRect,
} from '@bim-light/core';
import { FileError } from '../files.ts';
import { error, text, type McpResult } from '../result.ts';
import { BRIDGE_VERSION } from '../version.ts';
import { compareTool, type ModelOutlines } from './compare-tool.ts';
import { overlayTool } from './overlay-tool.ts';
import { dimsTool, regionArg } from './dims-tool.ts';
import { factsTool } from './facts-tool.ts';
import { outlinesTool } from './outlines-tool.ts';
import { renderRegion } from './render.ts';
import { Sheets, type OpenSheet } from './sheets.ts';

export { PDF_TOOL_NAMES, PDF_TOOLS } from './tool-defs.ts';

/** Spustí nástroj pdf.*; chyby souboru a dotazu vrací jako { ok: false, error } s nápovědou. */
export async function pdfTool(
  sheets: Sheets,
  name: string,
  args: Record<string, unknown>,
  model?: ModelOutlines,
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
    if (name === 'pdf.dims') return dimsTool(s, args);
    if (name === 'pdf.outlines') return outlinesTool(s, args);
    if (name === 'pdf.facts') return factsTool(s, args);
    if (name === 'pdf.render') return await render(s, args);
    if (name === 'pdf.compare' && model) return compareTool(s, args, model);
    if (name === 'pdf.overlay' && model) return await overlayTool(s, args, model);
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
  const summary = sheetSummary(s.sheet, s.layout);
  // Měřítko oblasti stručně (PM2): číslo, zdroj a souhrn kót; kóty samotné vrací pdf_dims.
  const regions = summary.regions.map((r) => {
    const d = s.dims.find((x) => x.region === r.id);
    return d ? { ...r, scale: { scale: d.scale, source: d.source, summary: d.summary } } : r;
  });
  return {
    content: [
      text({
        ok: true,
        bridge: BRIDGE_VERSION,
        sheet: s.id,
        page: s.page,
        pages: s.pages,
        producer: s.producer,
        ...summary,
        regions,
      }),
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
    ...(args['frame'] !== undefined ? { frame: args['frame'] as RefFrame } : {}),
    ...(typeof args['limit'] === 'number' ? { limit: args['limit'] } : {}),
    ...(typeof args['cursor'] === 'string' ? { cursor: args['cursor'] } : {}),
  });
  return { content: [text({ ok: true, sheet: s.id, ...r })] };
}

async function render(s: OpenSheet, args: Record<string, unknown>): Promise<McpResult> {
  const region = regionArg(s, args);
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
