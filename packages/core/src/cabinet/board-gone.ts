// Zaniklý dílec skříně (smazaný, nebo ho přestavba už nevytvořila): co na něm stálo, zmizí s ním – kování,
// lamely a kóty k jeho hranám. Bez toho by se vazby chytly na příští dílec, který dostane uvolněné číslo.
// Ohýbaná deska a lamely podle jeho obrysu zůstanou, kde byly, s pevnou dráhou (jako u zmizelé hrany).
import { bentPath } from './bent-board.ts';
import { slatHostPath, type SlatClad } from './slat-clad.ts';
import { storedOf, withStored } from './stored-path.ts';
import type { Cabinet } from './types.ts';

function slatWithout(prev: Cabinet, s: SlatClad, gone: ReadonlySet<string>): SlatClad[] {
  const h = s.host;
  if (h.kind === 'board') return gone.has(h.id) ? [] : [s];
  if (h.kind !== 'path' || !h.follow || !gone.has(h.follow.boardId)) return [s];
  const p = slatHostPath(prev, s);
  return p ? [{ ...s, host: withStored(h, storedOf(p)) }] : [s];
}

/** Skříň `next` bez vazeb na dílce, které měla `prev` a `next` už nemá. */
export function withoutGoneBoards(prev: Cabinet, next: Cabinet): Cabinet {
  const now = new Set(next.boards.map((b) => b.id));
  const gone = new Set(prev.boards.map((b) => b.id).filter((id) => !now.has(id)));
  if (!gone.size) return next;
  const { slatClads: old, ...rest } = next;
  const slats = old?.flatMap((s) => slatWithout(prev, s, gone));
  const fittings = next.fittings?.filter((f) => !gone.has(f.host));
  const dims = next.dims?.filter((d) => !d.anchors?.some((a) => a && gone.has(a.board)));
  const bentBoards = next.bentBoards?.map((b) =>
    b.follow && gone.has(b.follow.boardId) ? withStored(b, storedOf(bentPath(prev, b))) : b,
  );
  return {
    ...rest,
    ...(fittings && { fittings }),
    ...(dims && { dims }),
    ...(bentBoards && { bentBoards }),
    ...(slats?.length && { slatClads: slats }),
  };
}
