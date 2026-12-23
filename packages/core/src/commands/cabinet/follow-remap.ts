// Vazba na obrys dílce po změně obrysu (atyp A3d, fronta nálezů A3d-1): ohýbaná deska a lamely odkazují na hrany
// obrysu pořadím (follow.from / to). Změna obrysu (sražení rohu, nová hrana) pořadí posune – hrany se proto
// přemapují podle geometrie: rovná hrana = stejná přímka a směr, oblouk = nejbližší oblouk se stejným smyslem;
// beze změny počtu hran zůstane pořadí (změna poloměru, rozměru). Zmizí-li hrana, prvek zůstane na místě
// s pevnou dráhou a příkaz to ohlásí.
import { boardOutlineEdges, type OutlineEdge } from '../../cabinet/board-edges.ts';
import { bentPath } from '../../cabinet/bent-board.ts';
import { followPath, type PartPathFollow } from '../../cabinet/path-follow.ts';
import { slatHostPath } from '../../cabinet/slat-clad.ts';
import type { Board, Cabinet } from '../../cabinet/types.ts';
import { storedOf, withStored } from '../../cabinet/stored-path.ts';

type Edge = OutlineEdge;

/** Hrany vodorovného dílce v souřadnicích skříně. */
const edgesOf = (b: Board): Edge[] =>
  boardOutlineEdges(b).map((e) => ({
    ...e,
    a: { x: e.a.x + b.x, y: e.a.y + b.y },
    b: { x: e.b.x + b.x, y: e.b.y + b.y },
  }));

const onLine = (e: Edge, p: { x: number; y: number }) => {
  const d = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y) || 1;
  return Math.abs(((e.b.x - e.a.x) * (p.y - e.a.y) - (e.b.y - e.a.y) * (p.x - e.a.x)) / d) < 0.5;
};
const mid = (e: Edge) => ({ x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2 });

/** Nové pořadí hrany `i` po změně obrysu; undefined = hrana zmizela. */
export function remapEdgeIndex(
  before: readonly Edge[],
  after: readonly Edge[],
  i: number,
): number | undefined {
  const e = before[i];
  if (!e) return undefined;
  const kind = (x: Edge) => Math.sign(x.bulge);
  if (before.length === after.length && after[i] && kind(after[i]) === kind(e)) return i;
  if (!e.bulge) {
    const dot = (x: Edge) => (x.b.x - x.a.x) * (e.b.x - e.a.x) + (x.b.y - x.a.y) * (e.b.y - e.a.y);
    return after.find((x) => !x.bulge && onLine(e, x.a) && onLine(e, x.b) && dot(x) > 0)?.index;
  }
  const m = mid(e);
  const arcs = after.filter((x) => kind(x) === kind(e));
  const dist = (x: Edge) => Math.hypot(mid(x).x - m.x, mid(x).y - m.y);
  return arcs.sort((p, q) => dist(p) - dist(q))[0]?.index;
}

function remapped(f: PartPathFollow, before: readonly Edge[], after: readonly Edge[]): PartPathFollow | null {
  const from = remapEdgeIndex(before, after, f.from);
  const to = remapEdgeIndex(before, after, f.to);
  return from === undefined || to === undefined ? null : { ...f, from, to };
}

/**
 * Skříň `next` (dílec `boardId` s novým obrysem) s přemapovanou vazbou ohýbaných desek a lamel; `prev` = skříň
 * před změnou. Vrátí i hlášky o prvcích, které vazbu ztratily.
 */
export function remapFollows(
  prev: Cabinet,
  next: Cabinet,
  boardId: string,
): { cabinet: Cabinet; notes: string[] } {
  const b0 = prev.boards.find((x) => x.id === boardId);
  const b1 = next.boards.find((x) => x.id === boardId);
  const notes: string[] = [];
  if (!b0 || !b1 || b0.orientation !== 'flat') return { cabinet: next, notes };
  const [before, after] = [edgesOf(b0), edgesOf(b1)];
  const bentBoards = next.bentBoards?.map((x) => {
    if (x.follow?.boardId !== boardId) return x;
    const f = remapped(x.follow, before, after);
    if (f) return withStored(x, storedOf(followPath(next, f) ?? bentPath(prev, x), f));
    notes.push(
      `Ohýbaná deska ${x.name} už nesleduje obrys dílce (sledovaná hrana zmizela) – dráha zůstala na místě`,
    );
    return withStored(x, storedOf(bentPath(prev, x)));
  });
  const slatClads = next.slatClads?.map((s) => {
    const h = s.host;
    if (h.kind !== 'path' || h.follow?.boardId !== boardId) return s;
    const f = remapped(h.follow, before, after);
    const p = (f && followPath(next, f)) ?? slatHostPath(prev, s);
    if (!p) return s;
    if (f) return { ...s, host: withStored(h, storedOf(p, f)) };
    notes.push(
      `Lamely ${s.name} už nesledují obrys dílce (sledovaná hrana zmizela) – dráha zůstala na místě`,
    );
    return { ...s, host: withStored(h, storedOf(p)) };
  });
  return {
    cabinet: { ...next, ...(bentBoards && { bentBoards }), ...(slatClads && { slatClads }) },
    notes,
  };
}
