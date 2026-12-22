// Co kresba výkresu ukazuje (návrh výkresových listů 3.5): živý odkaz na pohled – název, měřítko a kresba se
// berou vždy z pohledu (Rozhodl Code 1, 3). Uložený pohled podlaží, řez / pohled (fasáda) a výkres místnosti
// (rozvinutý pohled, návrh výkresu interiéru 4.7), výkaz / legenda (tabulka, V3). Kresba se počítá jednou na
// model (mezipaměť podle modelu).
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Vec2 } from '../geometry/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { drawScheduleTable } from './schedule-drawing.ts';
import { sourceExists } from './source-info.ts';
import type { SheetSource, SheetSourceKind } from './types.ts';

export { SOURCE_KIND_LABEL, sourceExists, sourceInfo, type SourceInfo } from './source-info.ts';

const build = (m: Model, kind: SheetSourceKind, id: string): Drawing => {
  if (kind === 'view') return drawView(m, id);
  if (kind === 'section') return drawSection(m, id);
  if (kind === 'schedule') return drawScheduleTable(m, id) ?? { scale: 1, primitives: [] };
  return drawRoomElevation(m, id);
};
const memo = modelMemo((kind: SheetSourceKind, id: string) => `${kind}:${id}`, build, 24);

/** Části modelu, které kresbu pohledu, řezu ani výkresu místnosti nemění (tabulku seznamu výkresů ano). */
const SHEET_PARTS: ReadonlySet<string> = new Set(['sheets', 'sheetFolders', 'titleBlocks']);
let lastDrawn: Model | null = null;

/**
 * Model, podle kterého se pamatuje kresba: umístění, posun ani ořez kresby na listu pohledy nemění, takže se
 * po nich znovu nekreslí (fronta-nalezu-2 DP-10). Porovnávají se jen části modelu na nejvyšší úrovni.
 */
function drawnModel(m: Model, kind: SheetSourceKind): Model {
  if (kind === 'schedule') return m;
  const old = lastDrawn;
  if (old === m) return m;
  const keys = Object.keys(m) as (keyof Model)[];
  const same =
    old &&
    keys.length === Object.keys(old).length &&
    keys.every((k) => SHEET_PARTS.has(k) || old[k] === m[k]);
  if (same) return old;
  lastDrawn = m;
  return m;
}

/** Kresba pohledu v jeho souřadnicích (mm modelu); null = pohled chybí. */
export function sourceDrawing(m: Model, s: SheetSource): Drawing | null {
  return sourceExists(m, s) ? memo(drawnModel(m, s.kind), s.kind, s.id) : null;
}

export interface Box {
  readonly min: Vec2;
  readonly max: Vec2;
}

/** Rohy textu: odhad šířky písma a výška i s dotahy, natočení a kotva (jako vykreslení). */
function textCorners(p: Extract<Primitive, { kind: 'text' }>, scale: number): Vec2[] {
  const h = p.heightMm * scale;
  const w = textWidth(p.text, h);
  const x0 = p.align === 'left' ? 0 : p.align === 'right' ? -w : -w / 2;
  const [c, s] = [Math.cos(p.angle), Math.sin(p.angle)];
  const at = (x: number, y: number) => ({ x: p.at.x + x * c - y * s, y: p.at.y + x * s + y * c });
  const half = h * 0.75;
  return [at(x0, -half), at(x0 + w, -half), at(x0 + w, half), at(x0, half)];
}

const points = (p: Primitive, scale: number): readonly Vec2[] =>
  p.kind === 'text' ? textCorners(p, scale) : p.kind === 'line' ? p.points : p.polygon;

/** Obálka primitiv kresby (jednou na model – volá se při tahu kresby pro všechny ostatní). */
const boxMemo = modelMemo(
  (kind: SheetSourceKind, id: string) => `${kind}:${id}`,
  (m: Model, kind: SheetSourceKind, id: string) => envelope(memo(m, kind, id)),
  24,
);

/** Rozsah kresby: výřez uloženého pohledu, jinak obálka primitiv; prázdná nebo chybějící kresba = null. */
export function sourceBox(m: Model, s: SheetSource): Box | null {
  if (!sourceExists(m, s)) return null;
  const crop = s.kind === 'view' ? m.views[s.id]?.crop : null;
  return crop ?? boxMemo(drawnModel(m, s.kind), s.kind, s.id);
}

/** Obálka primitiv kresby včetně celých textů (bez okraje); prázdná kresba = null. */
export function envelope(d: Drawing): Box | null {
  let min = { x: Infinity, y: Infinity };
  let max = { x: -Infinity, y: -Infinity };
  for (const p of d.primitives)
    for (const q of points(p, d.scale)) {
      min = { x: Math.min(min.x, q.x), y: Math.min(min.y, q.y) };
      max = { x: Math.max(max.x, q.x), y: Math.max(max.y, q.y) };
    }
  return Number.isFinite(min.x) ? { min, max } : null;
}
