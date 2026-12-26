// Proč je kus nábytku v půdorysu zakrytý a čím (základ 11): stejný výpočet jako kresba, pro info box i AI.
import { furnitureMarks } from '../furniture/marks.ts';
import type { Id } from '../ids/index.ts';
import { itemTypeOf } from '../item/frame.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import type { PieceCover } from './cover.ts';
import type { AboveMode } from './draw-items.ts';
import { furnitureCover } from './draw.ts';
import type { OrderFrom } from './piece.ts';
import type { PlanOrder } from './types.ts';

export type CoverState = 'visible' | 'partly' | 'covered' | 'notDrawn';

export interface CoverRow {
  readonly id: Id;
  readonly mark: string;
  readonly name: string;
  /** Platné pořadí a odkud je: volba kusu, typu předmětu, nebo výchozí podle výšky. */
  readonly order: PlanOrder | 'auto';
  readonly orderFrom: OrderFrom;
  readonly state: CoverState;
  /** Zakrytá část délky čar kusu v procentech. */
  readonly percent: number;
  /** Nejvyšší bod kusu nad podlahou podlaží (mm). */
  readonly top: number;
  /** Co styl dělá s kusem celým nad rovinou řezu; null = kus je níž (nebo má přednost). */
  readonly aboveCutPlane: AboveMode | null;
  readonly coveredBy: readonly {
    readonly id: Id;
    readonly mark: string;
    readonly name: string;
    readonly top: number;
    /** height = je výš, order = má přednost podle ručního pořadí. */
    readonly reason: 'height' | 'order';
  }[];
}

function labelOf(m: Model, id: Id): { mark: string; name: string } {
  const w = m.worktops?.[id];
  if (w) return { mark: w.mark, name: w.name };
  const sym = m.symbols?.[id];
  if (sym) return { mark: '', name: `značka ${m.blocks[sym.blockId]?.name ?? ''}`.trim() };
  const it = m.items?.[id];
  const name = m.cabinets?.[id]?.name ?? (it && itemTypeOf(m, it)?.name) ?? '';
  return { mark: furnitureMarks(m).get(id) ?? '', name };
}

const stateOf = (c: PieceCover): CoverState => {
  if (c.piece.above === 'none') return 'notDrawn';
  if (c.hidden < 1) return 'visible';
  return c.hidden > c.total - 1 ? 'covered' : 'partly';
};

function rowOf(m: Model, view: View, all: ReadonlyMap<Id, PieceCover>, c: PieceCover): CoverRow {
  const zero = m.storeys[view.storeyId]?.elevation ?? 0;
  const top = (x: PieceCover) =>
    Math.round(x.piece.parts().own.reduce((a, p) => Math.max(a, p.top), -Infinity) - zero);
  const by = [...c.by].sort((a, b) => b[1] - a[1]).flatMap(([id]) => all.get(id) ?? []);
  return {
    id: c.piece.id,
    ...labelOf(m, c.piece.id),
    order: c.piece.order ?? 'auto',
    orderFrom: c.piece.orderFrom,
    state: stateOf(c),
    percent: c.total > 0 ? Math.round((100 * c.hidden) / c.total) : 0,
    top: top(c),
    aboveCutPlane: c.piece.above,
    coveredBy: by.map((o) => ({
      id: o.piece.id,
      ...labelOf(m, o.piece.id),
      top: top(o),
      reason: o.piece.rank > c.piece.rank ? 'order' : 'height',
    })),
  };
}

/** Zakrytí jednoho kusu v půdorysu; null = kus se v pohledu nekreslí. */
export function coverRow(m: Model, view: View, id: Id): CoverRow | null {
  const all = furnitureCover(m, view);
  const c = all.get(id);
  return c ? rowOf(m, view, all, c) : null;
}

/** Zakrytí všech kusů, které se v půdorysu kreslí. */
export function coverRows(m: Model, view: View): CoverRow[] {
  const all = furnitureCover(m, view);
  return [...all.values()].map((c) => rowOf(m, view, all, c));
}
