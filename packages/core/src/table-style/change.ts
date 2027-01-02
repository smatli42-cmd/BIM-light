// Změna vzhledu tabulky, jak ji zadá uživatel nebo AI: kromě hodnot stylu i rychlé volby čar, přenesení vzhledu části
// a celková šířka. Výsledek je vždy celý styl; co se do výkazu uloží, rozhodne resolve.ts (jen rozdíl).
import { applyPatch } from './patch.ts';
import { NO_LINE } from './presets.ts';
import {
  columnKey,
  TABLE_LINES,
  type TableLine,
  type TableLineKey,
  type TablePart,
  type TablePatch,
  type TableStyle,
} from './types.ts';

/** Rychlé volby čar a pera, která dostane čára zapnutá znovu. */
export const LINE_PRESETS = ['all', 'horizontal', 'outline', 'none'] as const;
export type LinePreset = (typeof LINE_PRESETS)[number];
export const LINE_PRESET_LABELS: Readonly<Record<LinePreset, string>> = {
  all: 'Všechny',
  horizontal: 'Vodorovné',
  outline: 'Jen obrys',
  none: 'Žádné',
};
const SHOWN: Readonly<Record<LinePreset, readonly TableLineKey[]>> = {
  all: TABLE_LINES,
  horizontal: ['head', 'row', 'total'],
  outline: ['outer'],
  none: [],
};
const PENS: Readonly<Record<TableLineKey, number>> = { outer: 5, head: 4, side: 2, col: 2, row: 2, total: 4 };
/** Pero čáry, které uživatel vybral barvu nebo druh, i když se nekreslila. */
const COLORED_PEN = 3;

export interface TableChange extends TablePatch {
  readonly linePreset?: LinePreset;
  /** Vzhled části `from` přenést na část `to`. */
  readonly copyPart?: { readonly from: TablePart; readonly to: TablePart };
}

function linesOf(s: TableStyle, preset: LinePreset): TableStyle['lines'] {
  const own = (k: TableLineKey): TableLine => {
    const old = s.lines[k];
    if (!SHOWN[preset].includes(k)) return { ...old, pen: null };
    return old.pen === null ? { ...NO_LINE, pen: PENS[k] } : old;
  };
  return Object.fromEntries(TABLE_LINES.map((k) => [k, own(k)])) as TableStyle['lines'];
}

/** Doplní, co ze změny plyne: celý obrys, název psaný tabulkou a pero čáry, která dostala barvu. */
function completed(s: TableStyle, p: TablePatch): TablePatch {
  const lines = Object.fromEntries(
    Object.entries(p.lines ?? {}).map(([k, l]) => {
      const off = s.lines[k as TableLineKey].pen === null && l.pen === undefined;
      return [k, off ? { ...l, pen: COLORED_PEN } : l];
    }),
  );
  return {
    ...p,
    ...(p.lines && { lines }),
    ...(p.lines?.outer && p.bottomLine === undefined && { bottomLine: null }),
    ...(p.parts?.title && s.title === 'sheet' && p.title === undefined && { title: 'own' as const }),
  };
}

/** Styl po změně. */
export function changedStyle(s: TableStyle, c: TableChange): TableStyle {
  const { linePreset, copyPart, ...patch } = c;
  let out = s;
  if (linePreset) out = { ...out, lines: linesOf(out, linePreset), bottomLine: null };
  if (copyPart) {
    const title = copyPart.to === 'title' && out.title === 'sheet' ? { title: 'own' as const } : {};
    out = { ...out, ...title, parts: { ...out.parts, [copyPart.to]: out.parts[copyPart.from] } };
  }
  return applyPatch(out, completed(out, patch));
}

/** Sloupce zadané klíčem pole → klíče stylu pro druh výkazu `source`. */
export function forSource(source: string, columns: TablePatch['columns']): TablePatch['columns'] {
  return columns && Object.fromEntries(Object.entries(columns).map(([k, c]) => [columnKey(source, k), c]));
}
