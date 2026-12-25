// Výšky terénních hran (navrh-teren 3.2): plochá čára je dostane z bodů, které na ní leží, mezi nimi klesá rovnoměrně.
// Za posledním známým bodem program výšku nehádá. Nic se neukládá – oprava bodu opraví i hranu.
import type { Breakline, BreakVertex, EdgeHeightFrom } from '../breakline-types.ts';
import type { SurveyPoint } from '../survey-types.ts';
import type { Terrain } from '../types.ts';
import { PlaneHash } from './hash.ts';
import { lowSideOf, offsetLine } from './edge-side.ts';
import { heightOf, isUsed, surveysOf } from './points.ts';

export const TOLERANCE = 0.05;
/** Vodorovná vzdálenost hlavy a paty zídky v síti (m): v síti nesmí být dvě výšky na jednom místě. */
export const WALL_GAP = 0.02;
/** Menší rozdíl hlavy a paty není zídka. */
const LEAST = 0.02;

export interface EdgePoint {
  readonly e: number;
  readonly n: number;
  readonly z: number;
  readonly low?: number;
}
export interface EdgeVertex {
  readonly e: number;
  readonly n: number;
  /** Výška (m Bpv, i s posunem souboru); null = neznámá. */
  readonly z: number | null;
  readonly from: EdgeHeightFrom | null;
  /** Dolní výška zídky nebo obrubníku. */
  readonly low: number | null;
  /** Vzdálenost od začátku čáry (m). */
  readonly at: number;
  /** Pořadí vrcholu ve výkresu; null = bod geodeta vložený mezi vrcholy. */
  readonly own: number | null;
}
/**
 * ok = v terénu celá; open = konec bez výšky čeká na rozhodnutí; low = zídka bez dolní výšky; few = méně než dvě výšky,
 * zůstává podkladem; off = uživatel ji má jen jako podklad.
 */
export type EdgeState = 'ok' | 'open' | 'low' | 'few' | 'off';
export interface ResolvedEdge {
  readonly line: Breakline;
  readonly vertices: readonly EdgeVertex[];
  /** Druhá, dolní čára, je-li nakreslená; u hrany svahu je to druhá hrana. */
  readonly foot: readonly EdgeVertex[];
  /** Kolik bodů geodeta na čáře leží. */
  readonly points: number;
  readonly length: number;
  readonly open: { readonly start: boolean; readonly end: boolean };
  readonly state: EdgeState;
}
/** Čára pro síť: po sobě jdoucí body se známou výškou. */
export interface Strand {
  readonly id: string;
  readonly wall: boolean;
  readonly points: readonly (readonly [e: number, n: number, z: number])[];
}

interface Draft extends Omit<EdgeVertex, 'z' | 'low' | 'from'> {
  z: number | null;
  low: number | null;
  from: EdgeHeightFrom | null;
}
type Ground = (e: number, n: number) => number | null;
type Hash = PlaneHash<EdgePoint>;

const far = (a: { e: number; n: number }, b: { e: number; n: number }) => Math.hypot(a.e - b.e, a.n - b.n);
export const isWall = (l: Pick<Breakline, 'kind'>) => l.kind === 'wall' || l.kind === 'kerb';

interface Hit {
  readonly p: EdgePoint;
  readonly at: number;
  readonly d: number;
}

/** Body do odchylky od čáry, seřazené podél ní; čára, která bodem projde dvakrát, ho má dvakrát. */
function hitsOn(line: readonly BreakVertex[], hash: Hash, tol: number): Hit[] {
  const out: Hit[] = [];
  let from = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1] as BreakVertex, line[i] as BreakVertex];
    const [dx, dy] = [b.e - a.e, b.n - a.n];
    const len = Math.hypot(dx, dy);
    for (const p of hash.near((a.e + b.e) / 2, (a.n + b.n) / 2, len / 2 + tol)) {
      const k = len ? Math.min(1, Math.max(0, ((p.e - a.e) * dx + (p.n - a.n) * dy) / (len * len))) : 0;
      const d = Math.hypot(p.e - a.e - dx * k, p.n - a.n - dy * k);
      if (d <= tol) out.push({ p, at: from + len * k, d });
    }
    from += len;
  }
  out.sort((x, y) => x.at - y.at || x.d - y.d);
  return out.filter((h, i) => !out.slice(Math.max(0, i - 8), i).some((g) => g.p === h.p && h.at - g.at <= 2 * tol));
} // prettier-ignore

/** Výška z bodů na jednom místě čáry: u zídky hlava a pata, jinak nejbližší bod. */
function heightsOf(group: readonly Hit[], wall: boolean): { p: EdgePoint; low: number | null } {
  const sorted = [...group].sort((a, b) => (wall ? b.p.z - a.p.z : a.d - b.d));
  const { p } = sorted[0] as Hit;
  const low = Math.min(...group.map((h) => h.p.low ?? h.p.z));
  return { p, low: wall && p.z - low >= LEAST ? low : null };
}

/** Vrcholy čáry a body geodeta na ní, s výškami, které jsou známé přímo. */
function draftOf(line: readonly BreakVertex[], hits: readonly Hit[], l: Breakline, shift: number): Draft[] {
  const [tol, wall] = [l.tolerance ?? TOLERANCE, isWall(l)];
  let at = 0;
  const own = line.map((v, i): Draft => {
    if (i) at += far(line[i - 1] as BreakVertex, v);
    const up = (z: number | undefined) => (z === undefined ? null : z + shift);
    return { e: v.e, n: v.n, z: up(v.z), low: up(v.low), from: v.from ?? null, at, own: i };
  });
  const groups = own.map((): Hit[] => []);
  const between: Hit[][] = [];
  for (const h of hits) {
    // Čára se může vrátit do téhož místa, proto i vzdálenost po čáře.
    const i = own.findIndex((v) => far(v, h.p) <= tol && Math.abs(v.at - h.at) <= 2 * tol);
    const last = between.at(-1);
    if (i >= 0) groups[i]?.push(h);
    else if (last && h.at - (last[0] as Hit).at <= tol) last.push(h);
    else between.push([h]);
  }
  const placed = own.map((v, i): Draft => {
    const g = groups[i] as Hit[];
    if (!g.length) return v;
    const { p, low } = heightsOf(g, wall);
    return { ...v, e: p.e, n: p.n, z: p.z, low: low ?? (v.low !== null && v.low < p.z ? v.low : null), from: 'point' }; // prettier-ignore
  });
  const added = between.map((g): Draft => {
    const { p, low } = heightsOf(g, wall);
    return { e: p.e, n: p.n, z: p.z, low, from: 'point', at: (g[0] as Hit).at, own: null };
  });
  return [...placed, ...added].sort((a, b) => a.at - b.at);
}

/** Uzavřená čára začne u známé výšky, aby se dopočítala i přes svůj začátek. */
function turned(list: readonly Draft[], length: number): Draft[] {
  const [a, b] = [list[0] as Draft, list.at(-1) as Draft];
  const k = list.findIndex((v) => v.z !== null);
  if (list.length < 4 || far(a, b) > 0.01 || k <= 0) return [...list];
  const from = (list[k] as Draft).at;
  const start = list[k] as Draft;
  return [
    ...list.slice(k).map((v) => ({ ...v, at: v.at - from })),
    ...list.slice(1, k).map((v) => ({ ...v, at: v.at - from + length })),
    { ...start, at: length },
  ];
}

/** Mezi dvěma známými čísly rovnoměrně podle délky. */
function filled(list: readonly Draft[], key: 'z' | 'low', mark: (v: Draft, value: number) => void) {
  let last = -1;
  list.forEach((b, i) => {
    const zb = b[key];
    if (zb === null) return;
    const a = list[last];
    for (let k = last + 1; a && k < i; k++) {
      const v = list[k] as Draft;
      const za = a[key] as number;
      mark(v, za + ((zb - za) * (v.at - a.at)) / (b.at - a.at || 1));
    }
    last = i;
  });
}

function completed(list: Draft[], l: Breakline, ground: Ground | null): Draft[] {
  filled(list, 'z', (v, z) => ((v.z = z), (v.from = 'between')));
  const known = list.flatMap((v, i) => (v.z === null ? [] : [i]));
  const [first, last] = [known[0] ?? list.length, known.at(-1) ?? -1];
  list.forEach((v, i) => {
    const rule = i < first ? l.start : i > last ? l.end : undefined;
    const z = rule === 'around' && ground && last >= 0 ? ground(v.e, v.n) : null;
    if (z !== null) [v.z, v.from] = [z, 'around'];
  });
  if (!isWall(l)) for (const v of list) v.low = null;
  else if (l.height !== undefined) for (const v of list) v.low = v.z === null ? null : v.z - (l.height as number);
  else filled(list, 'low', (v, low) => (v.low = Math.min(low, v.z ?? low)));
  return list;
} // prettier-ignore

export class EdgeReader {
  private readonly hash: Hash;
  /** Nižší body u zídky, které nahradila její pata; platí po `strands`. */
  readonly absorbed = new Set<EdgePoint>();

  constructor(
    readonly points: readonly EdgePoint[],
    private readonly ground: Ground | null,
  ) {
    this.hash = new PlaneHash(points, 5, (p) => [p.e, p.n]);
  }

  private read(line: readonly BreakVertex[], l: Breakline, shift: number) {
    const hits = hitsOn(line, this.hash, l.tolerance ?? TOLERANCE);
    const draft = draftOf(line, hits, l, shift);
    const length = (draft.at(-1) as Draft).at;
    const vertices = completed(turned(draft, length), l, this.ground);
    return {
      vertices,
      length,
      points: new Set(hits.map((h) => `${h.p.e.toFixed(3)} ${h.p.n.toFixed(3)}`)).size,
    };
  }

  resolve(l: Breakline, shift = 0): ResolvedEdge {
    const { vertices, length, points } = this.read(l.vertices, l, shift);
    const { height: _h, ...plain } = l;
    const foot = l.foot ? this.read(l.foot, { ...plain, kind: 'slope' }, shift).vertices : [];
    const known = vertices.filter((v) => v.z !== null).length;
    const open = {
      start: known > 0 && vertices[0]?.z === null && !l.start,
      end: known > 0 && vertices.at(-1)?.z === null && !l.end,
    };
    const lows = l.foot ? foot.filter((v) => v.z !== null) : vertices.filter((v) => v.low !== null);
    const state: EdgeState =
      l.kind === 'none' ? 'off' : known < 2 ? 'few' : isWall(l) && lows.length < 2 ? 'low' : open.start || open.end ? 'open' : 'ok'; // prettier-ignore
    return { line: l, vertices, foot, points, length, open, state };
  }

  /** Nižší body u zídky se vyřadí jen tam, kde je její pata v síti opravdu nahradí. */
  private absorb({ line: l, vertices }: ResolvedEdge, foot: readonly Strand['points'][]) {
    const tol = l.tolerance ?? TOLERANCE;
    const heads = new Set(vertices.map((v) => `${v.e} ${v.n}`));
    const covered = new PlaneHash(foot.flat(), 5, (p) => [p[0], p[1]]);
    for (const { p } of hitsOn(l.vertices, this.hash, tol))
      if (!heads.has(`${p.e} ${p.n}`) && covered.near(p.e, p.n, 2 * tol).length) this.absorbed.add(p);
  }

  /** Čáry, které hrana do sítě přinese; u zídky vyplní i `absorbed`. */
  strands(r: ResolvedEdge): Strand[] {
    if (r.state === 'off' || r.state === 'few') return [];
    const { line: l, vertices: v } = r;
    const wall = isWall(l);
    const strand = (points: Strand['points']): Strand => ({ id: l.id, wall, points });
    const head = runs(v, (x) => x.z).map(strand);
    if (l.foot) return [...head, ...runs(r.foot, (x) => x.z).map(strand)];
    const foot = runs(v, (x) => x.low);
    if (!foot.length) return head;
    this.absorb(r, foot);
    const side = l.lowSide ?? lowSideOf(v, this.hash);
    return [...head, ...foot.map((p) => strand(offsetLine(p, side, WALL_GAP)))];
  }
}

/** Úseky aspoň dvou sousedních vrcholů se známou výškou. */
function runs(list: readonly EdgeVertex[], z: (v: EdgeVertex) => number | null): Strand['points'][] {
  const out: [number, number, number][][] = [[]];
  for (const v of list) {
    const h = z(v);
    if (h !== null) out.at(-1)?.push([v.e, v.n, h]);
    else if (out.at(-1)?.length) out.push([]);
  }
  return out.filter((r) => r.length > 1);
}

/** Body všech zaměření, které jsou v terénu. */
export const edgePoints = (t: Terrain): EdgePoint[] =>
  surveysOf(t).flatMap(
    (s) =>
    s.points
      .filter(isUsed)
      .map((p) => ({ e: p.e, n: p.n, z: heightOf(s, p.z), ...(p.low !== undefined && { low: heightOf(s, p.low) }) })), // prettier-ignore
  );

/** O kolik je posunutý soubor, ze kterého hrana je. */
export const shiftOf = (t: Terrain, l: Breakline): number =>
  surveysOf(t).find((s) => s.id === l.sourceId)?.shiftZ ?? 0;

/** Body na zídce, u kterých čekají dvě výšky: platí obě, hlava a pata. */
export function wallPoints(points: readonly SurveyPoint[], l: Breakline): number[] {
  if (!isWall(l)) return [];
  const at = new Map<EdgePoint, number>();
  points.forEach((p, i) => {
    if (p.state === 'waiting' && p.z !== null && p.other) at.set({ e: p.e, n: p.n, z: p.z }, i);
  });
  const hash: Hash = new PlaneHash([...at.keys()], 5, (p) => [p.e, p.n]);
  return hitsOn(l.vertices, hash, l.tolerance ?? TOLERANCE).map((h) => at.get(h.p) as number);
}

/** Hrany nad body jednoho zaměření, bez posunu souboru (okno před vložením a čtení nanečisto). */
export function edgesOver(points: readonly SurveyPoint[], lines: readonly Breakline[], ground: Ground | null = null): ResolvedEdge[] {
  const list = points.filter(isUsed).map(({ e, n, z, low }): EdgePoint => ({ e, n, z, ...(low !== undefined && { low }) })); // prettier-ignore
  const reader = new EdgeReader(list, ground);
  return lines.map((l) => reader.resolve(l));
} // prettier-ignore
