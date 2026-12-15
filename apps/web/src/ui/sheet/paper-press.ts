// Stisk nástrojem Výběr na papíře (připomínka uživatele 2026-12-13, standard ručního kreslení 2.7): tah za tělo
// kresby posune celý výběr – přichycení se počítá od vložného bodu textu (u čáry od nejbližšího úchytu), stejnou
// službou jako kreslení, jeden příkaz selection.move. Stisk do prázdna táhne rámeček výběru se stejným pravidlem
// a vzhledem jako půdorys (boxOpOf, applyBoxPick, drawSelectBox).
import {
  draftGrips,
  paperDraftsInRect,
  rectOf,
  type DraftItem,
  type Id,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { DRAG_PX } from '../../interaction/mode.ts';
import { applyBoxPick, type BoxOp } from '../../interaction/tools/select/box-op.ts';
import type { Session } from '../../session/session.ts';
import type { PaperRect } from './paper-snap.ts';

const far = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y) > DRAG_PX;

/** Bod, za který se prvek táhne: vložný bod textu a popisky, jinak úchyt nejblíž místu stisku. */
export function dragRef(d: DraftItem, p: Vec2): Vec2 {
  const sh = d.shape;
  if (sh.kind === 'text') return sh.at;
  const gs = draftGrips(d);
  const near = (q: Vec2) => Math.hypot(q.x - p.x, q.y - p.y);
  return gs.reduce((a, b) => (near(b) < near(a) ? b : a), gs[0] ?? p);
}

/** Tah těla: `ref` = vložný bod, `offset` = ref − místo stisku, `vector` = posun po přichycení. */
export interface BodyDrag {
  readonly kind: 'body';
  readonly ids: readonly Id[];
  readonly ref: Vec2;
  readonly offset: Vec2;
  readonly screen: Vec2;
  readonly textHeight: number | undefined;
  /** Tah celku (obrys razítka = celé razítko, WholeMove), ne položek. */
  readonly whole: boolean;
  moved: boolean;
  vector: Vec2;
}

/**
 * Posun celku tahem za zamčenou položku (editor razítka: obrys = celé razítko po výkresu, připomínka uživatele
 * 2026-12-13). `is` = je výběr ten celek, `frame` = obrys pro přichycení (rámeček listu), `commit` = příkaz.
 */
export interface WholeMove {
  is(ids: readonly Id[]): boolean;
  frame(): PaperRect | null;
  commit(v: Vec2): void;
}

/** Rámeček výběru v souřadnicích obrazovky. */
export interface BoxDrag {
  readonly kind: 'box';
  readonly a: Vec2;
  b: Vec2;
  readonly op: BoxOp;
  moved: boolean;
}

export type PaperPress = BodyDrag | BoxDrag;

export function startBody(d: DraftItem, p: Vec2, screen: Vec2, ids: readonly Id[], whole = false): BodyDrag {
  const ref = dragRef(d, p);
  const textHeight = d.shape.kind === 'text' ? d.shape.height : undefined;
  const offset = { x: ref.x - p.x, y: ref.y - p.y };
  const vector = { x: 0, y: 0 };
  return { kind: 'body', ids, ref, offset, screen, textHeight, whole, moved: false, vector };
}

export const startBox = (screen: Vec2, op: BoxOp): BoxDrag => ({
  kind: 'box',
  a: screen,
  b: screen,
  op,
  moved: false,
});

/** Pohyb myši: true = tah začal (posun o víc než DRAG_PX). */
export function pressMoved(pr: PaperPress, screen: Vec2): boolean {
  if (pr.kind === 'box') pr.b = screen;
  if (!pr.moved && far(pr.kind === 'box' ? pr.a : pr.screen, screen)) pr.moved = true;
  return pr.moved;
}

/** Puštění: tah těla = jeden příkaz selection.move, rámeček = výběr položek vlastníka. */
export function pressUp(
  s: Session,
  pr: PaperPress,
  toWorld: (p: Vec2) => Vec2,
  owner: { kind: 'sheet' | 'titleBlock' | 'block'; id: Id },
  whole: WholeMove | null = null,
  /** Které položky smí okno vybrat (Editor 2D: ne skrytá ani zamčená hladina, ED2b). */
  keep: (id: Id) => boolean = () => true,
) {
  if (pr.kind === 'body') {
    const v = pr.vector;
    if (!pr.moved || Math.hypot(v.x, v.y) < 1e-9) return;
    if (pr.whole) return whole?.commit(v);
    s.run('selection.move', { draftIds: [...pr.ids], vector: v });
    return;
  }
  if (!pr.moved) return applyBoxPick(s.selection, null, pr.op);
  const r = rectOf(toWorld(pr.a), toWorld(pr.b));
  const ids = paperDraftsInRect(s.model, owner.kind, owner.id, r, pr.b.x < pr.a.x).filter(keep);
  applyBoxPick(s.selection, { draftIds: ids }, pr.op);
}

/** Tah úchytu čáry drží směr od sousedního bodu (konec čáry od druhého konce); text a body tvaru volně. */
export function gripFrom(m: Model, g: { id: Id; index: number }): Vec2 | null {
  const d = m.drafts[g.id];
  if (!d || (d.shape.kind !== 'line' && d.shape.kind !== 'polyline')) return null;
  const pts = draftGrips(d);
  return pts[g.index - 1] ?? pts[g.index + 1] ?? null;
}
