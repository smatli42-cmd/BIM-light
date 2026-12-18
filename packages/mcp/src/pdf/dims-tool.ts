// pdf_dims (navrh-pdf-podklad 5, PM2): kóty a měřítko oblastí listu. Bez rámce vrací zprávu spočtenou při
// otevření (Sheets), s rámcem počítá znovu – ověří měřítkem rámce a polohy kót dá v jeho mm. Kóty jsou
// stránkované po oblasti: limit (200), cursor jen s region.
import {
  frameError,
  RefQueryError,
  sheetDims,
  type RefFrame,
  type RefRegion,
  type RefScaleReport,
} from '@bim-light/core';
import { text, type McpResult } from '../result.ts';
import type { OpenSheet } from './sheets.ts';

const LIMIT = 200;

/** Oblast z argumentu region; neznámá oblast = chyba s výčtem oblastí listu. */
export function regionArg(s: OpenSheet, args: Record<string, unknown>): RefRegion | undefined {
  if (args['region'] === undefined) return undefined;
  const region = s.regions.find((r) => r.id === args['region']);
  if (!region)
    throw new RefQueryError(
      `Oblast ${String(args['region'])} neexistuje, list má ${s.regions.map((r) => r.id).join(', ') || 'žádné oblasti'}.`,
    );
  return region;
}

function frameArg(args: Record<string, unknown>): RefFrame | undefined {
  if (args['frame'] === undefined) return undefined;
  const e = frameError(args['frame']);
  if (e) throw new RefQueryError(e);
  return args['frame'] as RefFrame;
}

function pageArgs(args: Record<string, unknown>, region: RefRegion | undefined) {
  const limit = args['limit'] === undefined ? LIMIT : Number(args['limit']);
  if (!Number.isInteger(limit) || limit < 1 || limit > LIMIT)
    throw new RefQueryError(`limit musí být celé číslo 1–${LIMIT}.`);
  if (args['cursor'] === undefined) return { limit, start: 0 };
  if (!region) throw new RefQueryError('cursor platí jen s region (stránkují se kóty jedné oblasti).');
  const c = args['cursor'];
  const start = typeof c === 'string' && /^\d+$/.test(c) ? Number(c) : NaN;
  if (!Number.isInteger(start) || start < 0) throw new RefQueryError('cursor je číslo z minulé odpovědi.');
  return { limit, start };
}

function reportsOf(s: OpenSheet, region?: RefRegion, frame?: RefFrame): readonly RefScaleReport[] {
  if (frame || (region && !s.dims.some((d) => d.region === region.id)))
    return sheetDims(s.sheet, s.layout, frame, region);
  return region ? s.dims.filter((d) => d.region === region.id) : s.dims;
}

/** Spustí pdf_dims nad otevřeným listem. */
export function dimsTool(s: OpenSheet, args: Record<string, unknown>): McpResult {
  const region = regionArg(s, args);
  const frame = frameArg(args);
  const { limit, start } = pageArgs(args, region);
  const regions = reportsOf(s, region, frame).map((r) => {
    const dims = r.dims.slice(start, start + limit);
    const rest = r.dims.length - start - dims.length;
    return {
      ...r,
      dims,
      ...(rest > 0 ? (region ? { cursor: String(start + dims.length) } : { more: rest }) : {}),
    };
  });
  return { content: [text({ ok: true, sheet: s.id, regions })] };
}
