// Soubor DXF → kandidáti na značky (návrh Značky 2D 9.1): každý blok zvlášť a celý výkres; co se přeskočilo.
import { segmentsPoints, shapeSegments } from '../drafting/path.ts';
import type { DraftShape } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { isDrawing } from './entities.ts';
import { Flattener, flattenAll, TooMany, type Budget } from './flatten.ts';
import { keyOf, readDxfFile } from './read.ts';
import { WHOLE_DRAWING, type DxfDrawing, type DxfFile, type DxfSource, type Rec } from './types.ts';
import { strOf } from './values.ts';

export interface Box {
  readonly min: Vec2;
  readonly max: Vec2;
}

/** Obálka tvarů i s oblouky (text = vložný bod); prázdné = null. */
export function shapesBox(shapes: readonly DraftShape[]): Box | null {
  const min = { x: Infinity, y: Infinity };
  const max = { x: -Infinity, y: -Infinity };
  for (const s of shapes)
    for (const p of s.kind === 'text' ? [s.at] : segmentsPoints(shapeSegments(s))) {
      min.x = Math.min(min.x, p.x);
      min.y = Math.min(min.y, p.y);
      max.x = Math.max(max.x, p.x);
      max.y = Math.max(max.y, p.y);
    }
  return min.x <= max.x ? { min, max } : null;
}

function source(
  file: DxfFile,
  budget: Budget,
  name: string,
  inserted: number,
  fill: (f: Flattener) => void,
): DxfSource {
  const f = new Flattener(file, budget);
  try {
    fill(f);
  } catch (e) {
    if (!(e instanceof TooMany)) throw e;
    return { block: name, items: [], skipped: {}, box: null, inserted, error: e.message };
  }
  return {
    block: name,
    items: f.items,
    skipped: f.skipped,
    box: shapesBox(f.items.map((i) => i.shape)),
    inserted,
  };
}

/** Kolikrát je každý blok vložený přímo ve výkresu. */
function insertCounts(entities: readonly Rec[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of entities) {
    if (r.type !== 'INSERT') continue;
    const k = keyOf(strOf(r, 2) ?? '');
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}

/** Výkres jen z vložených bloků a popisků (nebo prázdný) = knihovna: nabídnou se bloky, jinak celý výkres. */
function suggest(file: DxfFile, sources: readonly DxfSource[]): string[] {
  const usable = sources.filter((s) => s.items.length);
  const blocks = usable.filter((s) => s.block !== WHOLE_DRAWING);
  const whole = usable.some((s) => s.block === WHOLE_DRAWING);
  if (whole && file.entities.some(isDrawing)) return [WHOLE_DRAWING];
  const placed = blocks.filter((s) => s.inserted > 0);
  if (placed.length) return placed.map((s) => s.block);
  return whole ? [WHOLE_DRAWING] : blocks.map((s) => s.block);
}

/** Přečte text DXF a rozloží ho na kandidáty; nečitelný soubor = `DxfError` s hláškou. */
export function readDxf(text: string): DxfDrawing {
  const file = readDxfFile(text);
  const budget: Budget = { items: 0, visited: 0 };
  const counts = insertCounts(file.entities);
  const all = [
    source(file, budget, WHOLE_DRAWING, 0, (f) => flattenAll(f, file.entities)),
    // Bloky s hvězdičkou jsou vnitřní (kóty, šrafy, listy).
    ...[...file.blocks.values()]
      .filter((b) => !b.name.startsWith('*'))
      .map((b) => source(file, budget, b.name, counts.get(keyOf(b.name)) ?? 0, (f) => f.block(b))),
  ];
  const sources = all.filter((s) => s.items.length || s.error || Object.keys(s.skipped).length);
  return { insunits: file.insunits, sources, suggested: suggest(file, sources), truncated: file.truncated };
}
