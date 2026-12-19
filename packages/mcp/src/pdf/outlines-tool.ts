// pdf_outlines (navrh-pdf-podklad 5, PM3): uzavřené obrysy oblasti listu složené z čar kresby (jádro
// findOutlines), číslované 1…n od největšího. at = obrys pod bodem, id = jeden obrys; frame = ve skutečných mm.
// Obrysy oblasti se počítají jednou a drží u otevřeného listu. layers = použité / vynechané hladiny (PM5-5),
// hidden = i čárkované skryté díly (PM5-6), outer = jen vnější obálky skupin čar (fronta-nalezu-2 PK-4).
import {
  findOutlines,
  frameError,
  outlineAt,
  outlineLayers,
  outlineOut,
  RefQueryError,
  type RefFrame,
  type RefOutline,
  type RefRegion,
} from '@bim-light/core';
import { text, type McpResult } from '../result.ts';
import { regionArg } from './dims-tool.ts';
import type { OpenSheet } from './sheets.ts';

const LIMIT = 50;

/** Obrysy oblasti (nebo listu) z paměti listu. */
export function outlinesOf(
  s: OpenSheet,
  region: RefRegion | undefined,
  layers?: readonly string[],
  hidden = false,
  outer = false,
) {
  const key = JSON.stringify([region?.id ?? null, layers ?? null, hidden, outer]);
  let list = s.outlines.get(key);
  if (!list) {
    list = findOutlines(s.sheet, region ?? null, { ...(layers ? { layers } : {}), hidden, outer });
    s.outlines.set(key, list);
  }
  return list;
}

/** Výčet čísel obrysů pro chybové hlášení („1–9“). */
export const outlineRange = (list: readonly RefOutline[]) =>
  list.length === 0 ? 'žádný obrys' : list.length === 1 ? 'obrys 1' : `obrysy 1–${list.length}`;

export function frameArg(args: Record<string, unknown>): RefFrame | undefined {
  if (args['frame'] === undefined) return undefined;
  const e = frameError(args['frame']);
  if (e) throw new RefQueryError(e);
  return args['frame'] as RefFrame;
}

const isPoint = (p: unknown): p is { x: number; y: number } =>
  typeof (p as { x?: unknown })?.x === 'number' && typeof (p as { y?: unknown })?.y === 'number';

/** Výběr obrysů podle id nebo bodu; jinak prvních limit. */
function pick(list: readonly RefOutline[], args: Record<string, unknown>, where: string): RefOutline[] {
  if (args['id'] !== undefined) {
    const o = list.find((x) => x.id === args['id']);
    if (!o)
      throw new RefQueryError(`Obrys ${String(args['id'])} neexistuje, ${where} má ${outlineRange(list)}.`);
    return [o];
  }
  if (args['at'] !== undefined) {
    if (!isPoint(args['at'])) throw new RefQueryError('at musí být bod {x, y} v mm papíru.');
    const o = outlineAt(list, args['at']);
    if (!o) throw new RefQueryError(`V bodě [${args['at'].x}; ${args['at'].y}] žádný obrys není (${where}).`);
    return [o];
  }
  const limit = args['limit'] === undefined ? LIMIT : Number(args['limit']);
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new RefQueryError('limit musí být 1–200.');
  return list.slice(0, limit);
}

/** Spustí pdf_outlines nad otevřeným listem. */
export function outlinesTool(s: OpenSheet, args: Record<string, unknown>): McpResult {
  const region = regionArg(s, args);
  const frame = frameArg(args);
  const layers = Array.isArray(args['layers']) ? (args['layers'] as string[]) : undefined;
  const list = outlinesOf(s, region, layers, args['hidden'] === true, args['outer'] === true);
  const used = outlineLayers(s.sheet, region ?? null, layers);
  const where = region ? `oblast ${region.id}` : 'list';
  const outlines = pick(list, args, where).map((o) => outlineOut(o, frame));
  return {
    content: [
      text({ ok: true, sheet: s.id, region: region?.id ?? null, total: list.length, layers: used, outlines }),
    ],
  };
}
