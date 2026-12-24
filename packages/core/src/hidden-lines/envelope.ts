// Dolní obálka: z kusů ploch podél úsečky vybere v každém místě ten nejbližší. Prochází se zleva doprava a drží se jen
// kusy, které v daném místě leží – dlouhá čára přes mnoho ploch se tak neporovnává s každou z nich v každém úseku.

/** Úsek [od, do] podílu délky a nejbližší trojúhelník (−1 = nic). */
export interface Span {
  readonly from: number;
  readonly to: number;
  readonly tri: number;
}

export interface Piece {
  /** Pořadí v seznamu; při shodě hloubky vyhrává dřívější. */
  readonly order: number;
  readonly tri: number;
  readonly lo: number;
  readonly hi: number;
  /** Hloubka (s předností tělesa) v podílech 0 a 1. */
  readonly d0: number;
  readonly d1: number;
}

/** Kratší úsek (podíl délky) se vynechá. */
const EPS = 1e-9;

/** Nejbližší kus v místě `u`; při shodě dřívější v seznamu. */
function nearest(live: readonly Piece[], u: number): Piece {
  let best = live[0] as Piece;
  let depth = best.d0 + (best.d1 - best.d0) * u;
  for (let i = 1; i < live.length; i++) {
    const p = live[i] as Piece;
    const d = p.d0 + (p.d1 - p.d0) * u;
    if (d < depth) [best, depth] = [p, d];
  }
  return best;
}

type Add = (from: number, to: number, tri: number) => void;

/** Úsek [a, b], ve kterém leží všechny kusy `live`; kde se plochy kříží, se rozdělí. */
function split(live: readonly Piece[], a: number, b: number, left: number, add: Add): void {
  if (live.length === 1) return add(a, b, (live[0] as Piece).tri);
  if (left === 0) return add(a, b, nearest(live, (a + b) / 2).tri);
  const p = nearest(live, a + (b - a) * 1e-3);
  const q = nearest(live, b - (b - a) * 1e-3);
  if (p === q) return add(a, b, p.tri);
  const slope = p.d1 - p.d0 - (q.d1 - q.d0);
  const u = Math.abs(slope) < 1e-300 ? (a + b) / 2 : (q.d0 - p.d0) / slope;
  if (!(u > a + EPS && u < b - EPS)) return add(a, b, p.tri);
  split(live, a, u, left - 1, add);
  split(live, u, b, left - 1, add);
}

/** Meze všech úseků vzestupně a bez opakování. */
function marksOf(pieces: readonly Piece[]): Float64Array {
  const all = new Float64Array(2 * pieces.length + 2);
  all[1] = 1;
  pieces.forEach((p, i) => {
    all[2 * i + 2] = p.lo;
    all[2 * i + 3] = p.hi;
  });
  all.sort();
  let n = 1;
  for (let i = 1; i < all.length; i++) if (all[i] !== all[n - 1]) all[n++] = all[i] as number;
  return all.subarray(0, n);
}

/** Posune se do místa `mid`: vyřadí kusy, které už skončily, a přidá ty, které začaly; pořadí zůstává podle seznamu. */
function advance(live: Piece[], waiting: Piece[], mid: number): void {
  let n = 0;
  for (const p of live) if (p.hi >= mid) live[n++] = p;
  live.length = n;
  for (let p = waiting[waiting.length - 1]; p && p.lo <= mid; p = waiting[waiting.length - 1]) {
    waiting.pop();
    if (p.hi < mid) continue;
    let at = live.length;
    while (at > 0 && (live[at - 1] as Piece).order > p.order) at--;
    live.splice(at, 0, p);
  }
}

/** Nejbližší kusy podél celé úsečky [0, 1]. */
export function envelope(pieces: readonly Piece[]): Span[] {
  const out: Span[] = [];
  const add: Add = (from, to, tri) => {
    const last = out[out.length - 1];
    if (last && last.tri === tri) out[out.length - 1] = { from: last.from, to, tri };
    else out.push({ from, to, tri });
  };
  const marks = marksOf(pieces);
  const live = pieces.filter((p) => p.lo <= 0);
  const waiting = pieces.filter((p) => p.lo > 0).sort((p, q) => q.lo - p.lo);
  for (let i = 0; i + 1 < marks.length; i++) {
    const [a, b] = [marks[i] as number, marks[i + 1] as number];
    if (b - a < EPS) continue;
    advance(live, waiting, (a + b) / 2);
    if (live.length) split(live, a, b, 4, add);
    else add(a, b, -1);
  }
  return out;
}
