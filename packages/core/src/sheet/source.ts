// Co kresba výkresu ukazuje (návrh výkresových listů 3.5): živý odkaz na pohled – název, měřítko a kresba se
// berou vždy z pohledu (Rozhodl Code 1, 3). Uložený pohled podlaží, řez / pohled (fasáda) a výkres místnosti
// (rozvinutý pohled, návrh výkresu interiéru 4.7), výkaz / legenda (tabulka, V3). Kresba se počítá jednou na
// model (mezipaměť podle modelu).
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { drawRoomElevation } from '../room-elevation/draw.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { drawScheduleTable } from './schedule-drawing.ts';
import type { SheetSource, SheetSourceKind } from './types.ts';

/** Druh pohledu česky (Organizátor, chybějící pohled). */
export const SOURCE_KIND_LABEL: Readonly<Record<SheetSourceKind, string>> = {
  view: 'Pohled',
  section: 'Řez / pohled',
  roomElevation: 'Výkres místnosti',
  schedule: 'Výkaz / legenda',
};

interface SourceInfo {
  readonly name: string;
  readonly scale: number;
}

/** Název a měřítko pohledu; null = pohled v projektu není (kresba „chybí pohled“). */
export function sourceInfo(m: Model, s: SheetSource): SourceInfo | null {
  if (s.kind === 'view') {
    const v = m.views[s.id];
    return v?.saved ? { name: v.name, scale: v.scale } : null;
  }
  if (s.kind === 'schedule') {
    const def = m.schedules[s.id];
    return def ? { name: def.name, scale: 1 } : null;
  }
  const x = s.kind === 'section' ? m.sections[s.id] : m.roomElevations[s.id];
  return x ? { name: x.name, scale: x.scale } : null;
}

export const sourceExists = (m: Model, s: SheetSource): boolean => !!sourceInfo(m, s);

const build = (m: Model, kind: SheetSourceKind, id: string): Drawing => {
  if (kind === 'view') return drawView(m, id);
  if (kind === 'section') return drawSection(m, id);
  if (kind === 'schedule') return drawScheduleTable(m, id) ?? { scale: 1, primitives: [] };
  return drawRoomElevation(m, id);
};
const memo = modelMemo((kind: SheetSourceKind, id: string) => `${kind}:${id}`, build, 24);

/** Kresba pohledu v jeho souřadnicích (mm modelu); null = pohled chybí. */
export function sourceDrawing(m: Model, s: SheetSource): Drawing | null {
  return sourceExists(m, s) ? memo(m, s.kind, s.id) : null;
}

export interface Box {
  readonly min: Vec2;
  readonly max: Vec2;
}

const points = (p: Primitive): readonly Vec2[] =>
  p.kind === 'text' ? [p.at] : p.kind === 'line' ? p.points : p.polygon;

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
  return crop ?? boxMemo(m, s.kind, s.id);
}

function envelope(d: Drawing): Box | null {
  let min = { x: Infinity, y: Infinity };
  let max = { x: -Infinity, y: -Infinity };
  for (const p of d.primitives)
    for (const q of points(p)) {
      min = { x: Math.min(min.x, q.x), y: Math.min(min.y, q.y) };
      max = { x: Math.max(max.x, q.x), y: Math.max(max.y, q.y) };
    }
  return Number.isFinite(min.x) ? { min, max } : null;
}
