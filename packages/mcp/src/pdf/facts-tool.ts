// pdf_facts (navrh-pdf-podklad 5, PM3): změřená fakta oblastí listu – rovnoběžky (tloušťky), řady shodných
// obrysů (lamely), legenda jako řádky a vazby oblastí (pohled ↔ půdorys, řez ↔ značka). Rozměry ve
// skutečných mm podle měřítka oblasti z pdf_open; oblast bez měřítka je v mm papíru (scale: null).
import {
  findLineRows,
  findParallels,
  findRows,
  legendRows,
  outlineItems,
  REF_TOL,
  regionLinks,
  type RefRegion,
} from '@bim-light/core';
import { text, type McpResult } from '../result.ts';
import { regionArg } from './dims-tool.ts';
import { outlinesOf } from './outlines-tool.ts';
import type { OpenSheet } from './sheets.ts';

const DRAWN = new Set(['plan', 'elevation', 'section', 'detail', 'unknown']);

const scaleOf = (s: OpenSheet, id: string) => s.dims.find((d) => d.region === id)?.scale ?? null;

function regionFacts(s: OpenSheet, r: RefRegion) {
  const scale = scaleOf(s, r.id);
  const k = scale ?? 1;
  if (r.kind === 'legend')
    return { region: r.id, kind: r.kind, title: r.title, rows: legendRows(s.sheet, r) };
  if (!DRAWN.has(r.kind)) return null;
  const items = outlineItems(s.sheet, r);
  const parallels = findParallels(items, k, REF_TOL);
  const lineRows = findLineRows(items, k, REF_TOL).slice(0, 8);
  return {
    region: r.id,
    kind: r.kind,
    title: r.title,
    scale,
    ...(parallels
      ? { parallels: parallels.slice(0, 12) }
      : { note: 'příliš mnoho čar – parallels vynechány' }),
    rows: findRows(outlinesOf(s, r), k, REF_TOL),
    ...(lineRows.length && { lineRows }),
  };
}

/** Spustí pdf_facts nad otevřeným listem (jedna oblast, nebo všechny a vazby mezi nimi). */
export function factsTool(s: OpenSheet, args: Record<string, unknown>): McpResult {
  const region = regionArg(s, args);
  const regions = (region ? [region] : s.regions).map((r) => regionFacts(s, r)).filter((x) => !!x);
  const links = regionLinks(s.sheet, s.regions, (id) => scaleOf(s, id)).filter(
    (l) => !region || l.from === region.id || l.to === region.id,
  );
  return { content: [text({ ok: true, sheet: s.id, regions, links })] };
}
