// Zámek řídicí kóty (navrh-atyp-nabytek-2 3.4, Rozhodl Code 3): zamčený úsek kóty drží rozměr jako jednoduchá
// vazba „posuň s sebou“ – když se hrana dílce jednoho konce pohne, druhý dílec se posune o totéž (řetěz vazeb).
// Žádný obecný řešič: vazby se projdou jednou dopředu; rozpor (dílec by se měl hnout dvakrát jinak, nebo
// stojící konec kóty by se musel hnout) = cyklus a nic se nezmění.
import { boardBox, boardFromBox, type LocalBox } from './frame.ts';
import { dimSegments, edgeValue, type DimAnchor, type LocalAxis } from './dim-anchors.ts';
import type { Board, Cabinet } from './types.ts';

/** Posun dílce po ose (zámek z ruční úpravy u vygenerovaného dílce, základ 16). */
export function shiftBoard(b: Board, axis: LocalAxis, delta: number): Board {
  const k = boardBox(b);
  const moved = boardFromBox(b, { ...k, [axis]: Math.round((k[axis] + delta) * 10) / 10 } as LocalBox);
  return b.gen ? { ...moved, locked: true } : moved;
}

/** Vazba zamčeného úseku: konce s odkazem na dílec. */
interface Link {
  readonly a: DimAnchor;
  readonly b: DimAnchor;
}

function lockedLinks(c: Cabinet): Link[] {
  return (c.dims ?? []).flatMap((d) =>
    (dimSegments(c, d) ?? []).flatMap((s) => {
      const [a, b] = [d.anchors?.[s.from], d.anchors?.[s.to]];
      // Zámek váže dílce; konec u výřezu se s dílcem hýbe sám (Rozhodl Code A1 9).
      return s.locked && a && b && !a.cutout && !b.cutout && a.board !== b.board ? [{ a, b }] : [];
    }),
  );
}

const edgeDelta = (before: Cabinet, after: Cabinet, a: DimAnchor) => {
  const [p, q] = [before, after].map((c) => c.boards.find((x) => x.id === a.board));
  return p && q ? edgeValue(boardBox(q), a.edge) - edgeValue(boardBox(p), a.edge) : 0;
};

/**
 * Dotáhne dílce zamčených kót po změně `before` → `after`. `seeds` = dílce změněné akcí uživatele, `fixed`
 * = dílce, které stát musí (druhý konec přepsané kóty). Vrací skříň, nebo null při cyklu / rozporu.
 */
export function followLockedDims(
  before: Cabinet,
  after: Cabinet,
  seeds: readonly string[],
  fixed: readonly string[] = [],
): Cabinet | null {
  const links = lockedLinks(before);
  if (!links.length) return after;
  let cur = after;
  const moved = new Set([...seeds, ...fixed]);
  for (let pass = 0, changed = true; changed && pass < 50; pass++) {
    changed = false;
    for (const l of links)
      for (const [from, to] of [
        [l.a, l.b],
        [l.b, l.a],
      ] as const) {
        if (!moved.has(from.board)) continue;
        const d = edgeDelta(before, cur, from);
        if (Math.abs(d) < 1e-6) continue;
        if (moved.has(to.board)) {
          if (Math.abs(edgeDelta(before, cur, to) - d) > 0.05) return null;
          continue;
        }
        const axis = to.edge[0] as LocalAxis;
        cur = { ...cur, boards: cur.boards.map((x) => (x.id === to.board ? shiftBoard(x, axis, d) : x)) };
        moved.add(to.board);
        changed = true;
      }
  }
  return cur;
}
