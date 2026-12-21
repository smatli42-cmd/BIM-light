// Přehled souboru DXF pro dialog a AI: zdroje s rozměrem v mm a tabulka hladin × barev (návrh Značky 2D 9.3).
import type { SymbolDirection } from '../block/types.ts';
import type { LineType } from '../style/types.ts';
import { directionOf, DXF_PEN, dxfKind, dxfUnits, UNIT_MM, type DxfUnit } from './symbols.ts';
import type { DxfDrawing, Skipped } from './types.ts';

export interface DxfLineRow {
  readonly layer: string;
  readonly color: string;
  readonly count: number;
  /** Pero podle zdroje (první nalezené), jinak výchozí 0,25 mm. */
  readonly pen: number;
  readonly lineType: LineType;
}

/** Hladiny × barvy vybraných zdrojů (jména bloků; chybí = všechny). */
export function dxfLines(d: DxfDrawing, blocks?: readonly string[]): DxfLineRow[] {
  const rows = new Map<string, { row: DxfLineRow; count: number }>();
  for (const s of d.sources) {
    if (blocks && !blocks.includes(s.block)) continue;
    for (const i of s.items) {
      const key = `${i.color}|${i.layer}`;
      const hit = rows.get(key);
      if (hit) hit.count++;
      else {
        const row = { layer: i.layer, color: i.color, count: 0, pen: i.pen ?? DXF_PEN, lineType: i.lineType };
        rows.set(key, { row, count: 1 });
      }
    }
  }
  return [...rows.values()]
    .map(({ row, count }) => ({ ...row, count }))
    .sort((a, b) => a.layer.localeCompare(b.layer, 'cs') || a.color.localeCompare(b.color));
}

export interface DxfSourceInfo {
  readonly block: string;
  /** Rozměr v mm při zjištěných jednotkách. */
  readonly width: number;
  readonly height: number;
  readonly direction: SymbolDirection | null;
  readonly items: number;
  readonly inserted: number;
  readonly suggested: boolean;
  readonly skipped: Skipped;
  readonly error?: string;
}

export function dxfInfo(d: DxfDrawing) {
  const { unit, guessed } = dxfUnits(d);
  const mm = (v: number) => Math.round(v * UNIT_MM[unit as DxfUnit] * 10) / 10;
  const sources = d.sources.map((s): DxfSourceInfo => ({
    block: s.block,
    width: s.box ? mm(s.box.max.x - s.box.min.x) : 0,
    height: s.box ? mm(s.box.max.y - s.box.min.y) : 0,
    direction: directionOf(s.block) ?? null,
    items: s.items.length,
    inserted: s.inserted,
    suggested: d.suggested.includes(s.block),
    skipped: s.skipped,
    ...(s.error && { error: s.error }),
  }));
  return {
    units: unit,
    guessed,
    kind: dxfKind(d, unit),
    sources,
    lines: dxfLines(d),
    truncated: d.truncated,
  };
}
