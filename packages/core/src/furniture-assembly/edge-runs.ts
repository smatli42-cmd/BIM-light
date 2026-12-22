// Lišty a desky po obvodu řad (navrh-nozky S7, S8, S12): sousední hrany se stejným odsazením dají jeden kus,
// tam, kde lišta zatočí, se oba kusy sejdou na pokos – ve vnitřním rohu je líc kratší, ve vnějším delší.
// Kus, za kterým lišta nepokračuje (stěna, spotřebič, jiná skříň), končí kolmo na konci hrany.
import type { MiterKind } from '../cabinet/miter.ts';
import type { OutlineEdge } from './row-outline.ts';
import type { Side } from './row-sides.ts';

/** Co s hranou obvodu: odsazení líce dovnitř (záporné = před hranu) a kusy, které se smějí spojit. */
export interface EdgeUse {
  readonly inset: number;
  readonly thickness: number;
  readonly group: string;
}

export interface Run {
  /** Strana, kam hledí líc. */
  readonly out: Side;
  /** Poloha líce napříč a rozsah kusu po délce včetně pokosů (delší strana). */
  readonly face: number;
  readonly from: number;
  readonly to: number;
  readonly thickness: number;
  readonly miter: { readonly start?: MiterKind; readonly end?: MiterKind };
  /** Hrany, ze kterých kus vznikl. */
  readonly edges: readonly OutlineEdge[];
  readonly group: string;
}

interface Piece {
  readonly out: Side;
  readonly at: number;
  readonly use: EdgeUse | null;
  readonly edges: OutlineEdge[];
}

const same = (a: Piece, e: OutlineEdge, use: EdgeUse | null) =>
  a.out === e.out &&
  Math.abs(a.at - e.at) < 0.5 &&
  (a.use === null) === (use === null) &&
  (!a.use || !use || (a.use.group === use.group && Math.abs(a.use.inset - use.inset) < 0.5));

/** Hrany smyčky spojené do rovných kusů. */
function piecesOf(loop: readonly OutlineEdge[], use: (e: OutlineEdge) => EdgeUse | null): Piece[] {
  const out: Piece[] = [];
  for (const e of loop) {
    const u = use(e);
    const last = out[out.length - 1];
    if (last && same(last, e, u)) last.edges.push(e);
    else out.push({ out: e.out, at: e.at, use: u, edges: [e] });
  }
  const [first, last] = [out[0], out[out.length - 1]];
  const e = first?.edges[0];
  // Smyčka se zavírá uprostřed kusu.
  if (first && last && e && first !== last && same(last, e, first.use)) {
    first.edges.unshift(...last.edges);
    out.pop();
  }
  return out;
}

/** Směr hrany po obvodu (proti směru hodin): +1 roste, −1 klesá. */
const along = (s: Side) => (s < 2 ? 1 : -1);
/** Souřadnice posunutá od hrany dovnitř o `d`. */
const inward = (s: Side, at: number, d: number) => (s === 0 || s === 3 ? at + d : at - d);

/** Konec kusu u sousedního kusu `n`: poloha (delší strana pokosu) a druh pokosu; jinak konec hrany. */
function corner(p: Piece, n: Piece | undefined, end: 'start' | 'end', plain: number) {
  if (!n?.use || n.out === p.out) return { at: plain, kind: undefined };
  const turn = end === 'start' ? (p.out - n.out + 4) % 4 : (n.out - p.out + 4) % 4;
  if (turn === 2) return { at: plain, kind: undefined };
  const face = inward(n.out, n.at, n.use.inset);
  // Vnější roh: líc je delší strana. Vnitřní roh: delší je zadní strana o tloušťku sousední lišty.
  if (turn === 1) return { at: face, kind: 'outer' as const };
  return { at: inward(n.out, face, n.use.thickness), kind: 'inner' as const };
}

function runOf(p: Piece, prev: Piece | undefined, next: Piece | undefined): Run | null {
  if (!p.use) return null;
  const lo = Math.min(...p.edges.map((e) => e.from));
  const hi = Math.max(...p.edges.map((e) => e.to));
  const up = along(p.out) > 0;
  const a = corner(p, up ? prev : next, up ? 'start' : 'end', lo);
  const b = corner(p, up ? next : prev, up ? 'end' : 'start', hi);
  if (b.at - a.at <= 1) return null;
  return {
    out: p.out,
    face: inward(p.out, p.at, p.use.inset),
    from: a.at,
    to: b.at,
    thickness: p.use.thickness,
    miter: { ...(a.kind && { start: a.kind }), ...(b.kind && { end: b.kind }) },
    edges: p.edges,
    group: p.use.group,
  };
}

/** Kusy po obvodu; `use` řekne, které hrany lištu mají. */
export function edgeRuns(
  loops: readonly (readonly OutlineEdge[])[],
  use: (e: OutlineEdge) => EdgeUse | null,
): Run[] {
  return loops.flatMap((loop) => {
    const ps = piecesOf(loop, use);
    const at = (i: number) => (ps.length > 1 ? ps[(i + ps.length) % ps.length] : undefined);
    return ps.flatMap((p, i) => runOf(p, at(i - 1), at(i + 1)) ?? []);
  });
}
