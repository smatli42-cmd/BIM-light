// pdf_compare (navrh-pdf-podklad 6.2, PM4): obrysy dílů modelu (dotaz element.outline2d, zavolá ho Router
// v programu nebo v souboru) proti obrysům oblasti výkresu ve skutečných mm; porovnání počítá jádro.
import {
  compareOutlines,
  outlineOut,
  RefQueryError,
  type CmpModelPart,
  type RefFrame,
} from '@bim-light/core';
import { text, type McpResult } from '../result.ts';
import { regionArg } from './dims-tool.ts';
import { frameArg, outlinesOf } from './outlines-tool.ts';
import type { OpenSheet } from './sheets.ts';

/** Výsledek dotazu element.outline2d (jen to, co porovnání potřebuje). */
export interface ModelOutlines {
  readonly view: string;
  /** Soustava modelu: world = podlaží, element = osy prvního prvku (PK-2). */
  readonly axes?: string;
  readonly elements: readonly {
    readonly elementId: string;
    readonly name: string;
    readonly parts: readonly CmpModelPart[];
  }[];
}

/** Rámec: zadaný, jinak měřítko oblasti z kót (pdf_open › regions › scale). */
function frameOf(s: OpenSheet, args: Record<string, unknown>, region: string): RefFrame {
  const f = frameArg(args);
  if (f) return f;
  const scale = s.dims.find((d) => d.region === region)?.scale;
  if (!scale) throw new RefQueryError(`Oblast ${region} nemá měřítko z kót – zadej frame {scale}.`);
  return { scale };
}

/** Díly všech prvků; u více prvků jméno „prvek: díl“ a id „prvek/díl“. */
function modelParts(m: ModelOutlines): CmpModelPart[] {
  const many = m.elements.length > 1;
  return m.elements.flatMap((e) =>
    e.parts.map((p) =>
      many ? { ...p, partId: `${e.elementId}/${p.partId}`, name: `${e.name}: ${p.name}` } : p,
    ),
  );
}

/** Spustí pdf_compare nad otevřeným listem s obrysy modelu. */
export function compareTool(s: OpenSheet, args: Record<string, unknown>, model: ModelOutlines): McpResult {
  const region = regionArg(s, args);
  if (!region) throw new RefQueryError('pdf_compare potřebuje region (oblast pohledu z pdf_open).');
  const frame = frameOf(s, args, region.id);
  const layers = Array.isArray(args['layers']) ? (args['layers'] as string[]) : undefined;
  const only = Array.isArray(args['outlines']) ? new Set(args['outlines'] as number[]) : null;
  const drawing = outlinesOf(s, region, layers, args['hidden'] === true)
    .filter((o) => !only || only.has(o.id))
    .map((o) => outlineOut(o, frame));
  const align = args['align'] === 'frame' ? 'frame' : 'auto';
  const tol = typeof args['tol'] === 'number' ? args['tol'] : undefined;
  const limit = typeof args['limit'] === 'number' ? args['limit'] : undefined;
  const opts = { view: model.view, align, ...(tol ? { tol } : {}), ...(limit ? { limit } : {}) } as const;
  const r = compareOutlines(modelParts(model), drawing, opts);
  return { content: [text({ ok: true, sheet: s.id, region: region.id, axes: model.axes, ...r })] };
}
