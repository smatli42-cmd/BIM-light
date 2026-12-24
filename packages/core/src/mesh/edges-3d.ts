// Hrany sítě ve 3D (STAV-tvary-3d H): z vyznačených hran zůstanou jen ty, které jsou na skutečném předmětu vidět.
// Díly téhož materiálu se berou jako jeden kus: spára mezi díly, které na sebe navazují, zmizí sama, stejně tak hrana
// dna s velkým zaoblením a hrana schovaná v sousedním dílu (prosvítala by těsně pod povrchem). Zlom měří edge-turn.ts.
// Kresba ve 2D bere vyznačené hrany beze změny.
import type { Vec3 } from '../covering/frame.ts';
import { crossAxes, edgeTurn, REACH, type Axes, type EdgeTurn } from './edge-turn.ts';
import { insideTest, type InsideTest } from './inside.ts';
import { pointsBox } from './transform.ts';
import { at, eachTriangle, type TriMesh } from './types.ts';

/** Krok zkoušení po délce hrany (mm) a nejvíc kroků na úsečku. */
const STEP = 40;
const MAX_STEPS = 24;
const HALVINGS = 5;
/** Podíl délky hrany, pod kterým je zaoblený úsek jen útržek (a hladký jen mezera). */
const FRAGMENT = 0.2;
/** Ostrý útržek v plynulé spáře: nejvýš tolik mm a dvacetina délky hrany. */
const CHIP = 40;
/** Bod schovaný v jiném dílu hlouběji než tolik (mm). */
const DEEP = 0.2;
/** Hrana delší než tolik se zkouší i mezi svými konci (mm). */
const LONG = 10;

export interface Edges3d {
  /** Hrany viditelné z každého směru jako úsečky [x, y, z, x, y, z, …] v soustavě sítě. */
  readonly lines: readonly number[];
  /**
   * Zaoblené vypuklé hrany: úsečka a normály ploch po obou stranách (12 čísel). Nekreslí se, když se jedna plocha dívá
   * k pozorovateli a druhá od něj – tam zaoblení kreslí silueta.
   */
  readonly rounded: readonly number[];
  /** Indexy bodů sítě schovaných uvnitř jiných dílů – silueta se tam nekreslí. */
  readonly buried: readonly number[];
}

interface Body {
  readonly inside: InsideTest;
  readonly lo: Vec3;
  readonly hi: Vec3;
}

const bodyOf = (m: TriMesh): Body => {
  const b = pointsBox(m.points);
  return { inside: insideTest(m), lo: b, hi: { x: b.x + b.dx, y: b.y + b.dy, z: b.z + b.dz } };
};
const near = ({ lo, hi }: Body, p: Vec3, r: number) =>
  p.x > lo.x - r && p.x < hi.x + r && p.y > lo.y - r && p.y < hi.y + r && p.z > lo.z - r && p.z < hi.z + r;

const dist = (a: Vec3, b: Vec3) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

const AROUND_POINT = [
  [1, 1, 1],
  [-1, -1, 1],
  [-1, 1, -1],
  [1, -1, -1],
].map((q) => q.map((v) => v * DEEP) as [number, number, number]);

/** Leží bod uvnitř některého dílu (ne jen na jeho povrchu)? */
const deepIn = (bodies: readonly Body[], p: Vec3): boolean =>
  bodies.some((b) => near(b, p, 0) && AROUND_POINT.every(([x, y, z]) => b.inside(p.x + x, p.y + y, p.z + z)));

const kindOf = (t: EdgeTurn) => (typeof t === 'string' ? t : 'round');

/** Úseky úsečky se stejným druhem hrany; místo změny dohledá půlením. */
function runs(n: number, turn: (t: number) => EdgeTurn): { t0: number; t1: number; turn: EdgeTurn }[] {
  const out: { t0: number; t1: number; turn: EdgeTurn }[] = [];
  for (let i = 0; i < n; i++) {
    const own = turn((i + 0.5) / n);
    const last = out.at(-1);
    if (last && kindOf(last.turn) === kindOf(own)) {
      last.t1 = (i + 1) / n;
      continue;
    }
    let [lo, hi] = [(i - 0.5) / n, (i + 0.5) / n];
    for (let k = 0; last && k < HALVINGS; k++) {
      const t = (lo + hi) / 2;
      if (kindOf(turn(t)) === kindOf(last.turn)) lo = t;
      else hi = t;
    }
    if (last) last.t1 = lo;
    out.push({ t0: last ? lo : 0, t1: (i + 1) / n, turn: own });
  }
  return out;
}

interface Piece {
  readonly p: Vec3;
  readonly q: Vec3;
  readonly turn: EdgeTurn;
}

/** Úseky jedné vyznačené hrany (celého obvodu) podle toho, jak se v nich láme povrch. */
function piecesOf(m: TriMesh, line: readonly number[], turn: (p: Vec3, axes: Axes) => EdgeTurn): Piece[] {
  const out: Piece[] = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [at(m.points, at(line, i)), at(m.points, at(line, i + 1))];
    const l = dist(a, b);
    if (l < 1e-6) continue;
    const axes = crossAxes(a, b);
    const n = Math.max(1, Math.min(MAX_STEPS, Math.ceil(l / STEP)));
    for (const r of runs(n, (t) => turn(lerp(a, b, t), axes)))
      out.push({ p: lerp(a, b, r.t0), q: lerp(a, b, r.t1), turn: r.turn });
  }
  return out;
}

const total = (pieces: readonly Piece[]) => pieces.reduce((s, x) => s + dist(x.p, x.q), 0);

const HIDDEN = new Set(['smooth', 'buried']);

/** Slabý zlom se rozhodne za celou hranu: kde převažuje plynulý povrch, zbyly by z ní jen útržky. */
function settled(pieces: readonly Piece[]): readonly Piece[] {
  const sum = (kinds: readonly string[]) => total(pieces.filter((x) => kinds.includes(kindOf(x.turn))));
  const turn = sum(['weak', 'sharp']) < sum(['smooth', 'round']) ? 'smooth' : 'sharp';
  return pieces.map((x) => (x.turn === 'weak' ? { ...x, turn } : x));
}

/** Krátký ostrý úsek uprostřed plynulé nebo schované spáry (dva díly s různě zaobleným rohem) je útržek, ne hrana. */
function withoutChips(pieces: readonly Piece[]): readonly Piece[] {
  const groups: Piece[][] = [];
  for (const x of pieces) {
    const last = groups.at(-1);
    if (last && kindOf(at(last, 0).turn) === kindOf(x.turn)) last.push(x);
    else groups.push([x]);
  }
  const most = Math.min(CHIP, total(pieces) / 20);
  const kind = (i: number) => kindOf(at(at(groups, (i + groups.length) % groups.length), 0).turn);
  return groups.flatMap((g, i) => {
    const chip = kind(i) === 'sharp' && [i - 1, i + 1].every((k) => HIDDEN.has(kind(k)));
    return chip && total(g) < most ? g.map((x) => ({ ...x, turn: 'smooth' as const })) : g;
  });
}

/** Zaoblená, nebo plynulá se rozhodne za celou hranu, aby z ní v rozích nezbyly útržky ani mezery. */
function evened(pieces: readonly Piece[]): readonly Piece[] {
  const sum = (kind: string) => total(pieces.filter((x) => kindOf(x.turn) === kind));
  const [round, smooth] = [sum('round'), sum('smooth')];
  if (!round || !smooth) return pieces;
  if (round < FRAGMENT * (round + smooth)) return pieces.filter((x) => kindOf(x.turn) !== 'round');
  if (smooth > FRAGMENT * (round + smooth)) return pieces;
  let last = pieces.find((x) => kindOf(x.turn) === 'round') as Piece;
  return pieces.map((x) => {
    if (kindOf(x.turn) === 'round') last = x;
    return x.turn === 'smooth' ? { ...x, turn: last.turn } : x;
  });
}

/** Švy: čára po povrchu je vidět všude, kde není schovaná v jiném dílu. */
function seamLines(m: TriMesh, hiding: readonly Body[]): number[] {
  return (m.seams ?? []).flatMap((line) =>
    line.slice(1).flatMap((q, i) => {
      const p = at(line, i);
      return deepIn(hiding, lerp(p, q, 0.5)) ? [] : [p.x, p.y, p.z, q.x, q.y, q.z];
    }),
  );
}

function visibleLines(m: TriMesh, bodies: readonly Body[], hiding: readonly Body[]) {
  const [lines, rounded]: [number[], number[]] = [[], []];
  const always = new Set(m.always ?? []);
  m.edges.forEach((line, e) => {
    const pieces = piecesOf(m, line, (p, axes) => {
      if (deepIn(hiding, p)) return 'buried';
      const close = bodies.filter((q) => near(q, p, REACH));
      const own = edgeTurn(p, axes, (x, y, z) => close.some((q) => q.inside(x, y, z)));
      return always.has(e) && own !== 'buried' ? 'sharp' : own;
    });
    for (const { p, q, turn } of evened(withoutChips(settled(pieces)))) {
      if (turn === 'smooth' || turn === 'buried' || turn === 'weak') continue;
      const to = turn === 'sharp' ? lines : rounded;
      to.push(p.x, p.y, p.z, q.x, q.y, q.z);
      if (turn !== 'sharp') for (const n of turn) to.push(n.x, n.y, n.z);
    }
  });
  return { lines: m.seams ? [...lines, ...seamLines(m, hiding)] : lines, rounded };
}

/**
 * Body schované v jiných dílech. Hrana mezi dvěma schovanými body, která je uprostřed venku (příčka zapuštěná oběma
 * konci), si oba konce vezme zpět – jinak by zmizela celá.
 */
function buriedPoints(m: TriMesh, others: readonly Body[]): number[] {
  const inside = m.points.map((p) => deepIn(others, p));
  const out = [...inside];
  const check = (i: number, j: number) => {
    if (!inside[i] || !inside[j] || (!out[i] && !out[j])) return;
    const [a, b] = [at(m.points, i), at(m.points, j)];
    const n = Math.min(MAX_STEPS, Math.floor(dist(a, b) / LONG));
    for (let k = 1; k <= n; k++)
      if (!deepIn(others, lerp(a, b, k / (n + 1)))) {
        out[i] = out[j] = false;
        return;
      }
  };
  eachTriangle(m, (a, b, c) => {
    check(a, b);
    check(b, c);
    check(c, a);
  });
  return out.flatMap((v, i) => (v ? [i] : []));
}

interface Known {
  readonly same: readonly TriMesh[];
  readonly hiding: readonly TriMesh[];
  readonly out: Edges3d;
}
const KNOWN = new WeakMap<TriMesh, Known[]>();
const equal = (a: readonly TriMesh[], b: readonly TriMesh[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Hrany sítě pro 3D. `same` = ostatní díly téhož materiálu (jeden kus), `hiding` = všechny ostatní neprůhledné díly
 * předmětu; vše v téže soustavě. Výsledek se pamatuje u sítě – stejné kusy ho mají společný.
 */
export function edges3d(m: TriMesh, same: readonly TriMesh[], hiding: readonly TriMesh[]): Edges3d {
  const known = KNOWN.get(m) ?? [];
  const old = known.find((k) => equal(k.same, same) && equal(k.hiding, hiding));
  if (old) return old.out;
  const others = hiding.map(bodyOf);
  const out = {
    ...visibleLines(m, [m, ...same].map(bodyOf), others),
    buried: others.length ? buriedPoints(m, others) : [],
  };
  KNOWN.set(m, [{ same, hiding, out }, ...known.slice(0, 3)]);
  return out;
}
