// Co do výkresu kusu patří: kus sám, u sestavy členové a společné díly, desky ležící jen na nich, předměty v nich
// a na nich uložené a digestoř nad deskou. Ostatní prvky pohled výkresu kusu neukáže ani jimi nic nezakryje (view/hidden.ts).
import type { Cabinet } from '../cabinet/types.ts';
import type { CabinetSolid } from '../cabinet/solids.ts';
import { hoodsOver } from '../furniture-assembly/deck-items.ts';
import { assemblyPickIds } from '../furniture-assembly/members.ts';
import type { Id } from '../ids/index.ts';
import { isHostedBy } from '../item/host-id.ts';
import { faceOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import type { PieceDrawing, PieceRef } from './types.ts';

export const pieceDrawingsOf = (m: Model): PieceDrawing[] => Object.values(m.pieceDrawings ?? {});

/** Kusy, ze kterých se cíl skládá (skříň nebo předmět sám, sestava = členové a společné díly). */
export function targetIds(m: Model, targetId: Id): Id[] {
  const a = m.furnitureAssemblies?.[targetId];
  if (a) return assemblyPickIds(m, a);
  return m.cabinets?.[targetId] || m.items?.[targetId] ? [targetId] : [];
}

/** Předmět na dílci, který do výkresu části nepatří. */
const offPart = (d: PieceDrawing, it: Item): boolean => {
  const host = faceOf(it)?.host;
  const part = d.parts?.find((p) => p.boards && isHostedBy(it, new Set([p.id])));
  return !!part && !(host && 'board' in host && part.boards?.includes(host.board[1]));
};

/** Kusy i s deskami a předměty, které k nim patří. */
export function scopeOf(m: Model, d: PieceDrawing): Set<Id> {
  const own = new Set(targetIds(m, d.targetId));
  const out = new Set(d.parts ? d.parts.map((p) => p.id) : own);
  for (const w of Object.values(m.worktops ?? {}))
    if (!d.parts && w.cabinetIds.length && w.cabinetIds.every((id) => out.has(id))) out.add(w.id);
  // Digestoř stojí sama, ale k lince patří (zkušební stavby 5-12).
  for (const w of Object.values(m.worktops ?? {}))
    if (!d.parts && out.has(w.id)) for (const it of hoodsOver(m, w)) out.add(it.id);
  // Předmět na předmětu nebo na desce: opakovaně, dokud něco přibývá.
  for (let n = -1; n !== out.size;) {
    n = out.size;
    for (const it of Object.values(m.items ?? {}))
      if (!out.has(it.id) && isHostedBy(it, out) && !offPart(d, it)) out.add(it.id);
  }
  return out;
}

const scopes = modelMemo(
  (drawingId: Id) => drawingId,
  (m: Model, drawingId: Id): ReadonlySet<Id> => {
    const d = m.pieceDrawings?.[drawingId];
    return d ? scopeOf(m, d) : new Set();
  },
);

/** Prvky, které pohledy výkresu ukazují. */
export const pieceScope = (m: Model, ref: PieceRef): ReadonlySet<Id> => scopes(m, ref.drawingId);

/** Skříň zúžená na dílce části → celá skříň (tělesa se počítají z celé a pak vyberou). */
const wholes = new WeakMap<Cabinet, { readonly whole: Cabinet; readonly boards: ReadonlySet<string> }>();
const narrowed = new WeakMap<Cabinet, Map<string, Cabinet>>();

/** Skříň, jak ji výkres části ukazuje: jen vybrané dílce; jinak tentýž objekt. */
export function shownPart(m: Model, view: { readonly piece?: PieceRef }, c: Cabinet): Cabinet {
  const boards =
    view.piece && m.pieceDrawings?.[view.piece.drawingId]?.parts?.find((p) => p.id === c.id)?.boards;
  if (!boards) return c;
  const key = boards.join('|');
  const by = narrowed.get(c) ?? new Map<string, Cabinet>();
  narrowed.set(c, by);
  const old = by.get(key);
  if (old) return old;
  const ids = new Set(boards);
  const next = { ...c, boards: c.boards.filter((b) => ids.has(b.id)) };
  wholes.set(next, { whole: c, boards: ids });
  by.set(key, next);
  return next;
}

/** Celá skříň k zúžené. */
export const wholeOf = (c: Cabinet): Cabinet => wholes.get(c)?.whole ?? c;

/** Patří těleso k vybranému dílci? I jeho kusy, úchytka čela a kování na dílci. */
function belongs(c: Cabinet, boards: ReadonlySet<string>, id: string): boolean {
  if (boards.has(id)) return true;
  const [kind = '', ref = ''] = id.split(':');
  if (kind === 'handle') return boards.has(id.slice('handle:'.length));
  if (kind === 'fit') return boards.has(c.fittings?.find((x) => x.id === ref)?.host ?? '');
  return [...boards].some((b) => id.startsWith(`${b}:`) || id.startsWith(`${b}/`) || id.startsWith(`${b}#`));
}

/** Tělesa zúžené skříně: jen vybrané dílce; u celé skříně vše. */
export function partSolids(c: Cabinet, all: readonly CabinetSolid[]): readonly CabinetSolid[] {
  const w = wholes.get(c);
  return w ? all.filter((x) => belongs(w.whole, w.boards, x.boardId)) : all;
}
