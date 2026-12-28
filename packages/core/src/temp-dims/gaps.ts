// Odstupy kusu na čtyři strany v jeho vlastních osách: o kolik jde kus posunout kolmo na stranu, než narazí na
// líc stěny nebo souseda (světlá vzdálenost). Nejbližší místo se hledá po celé šířce strany, ne jen v jejím
// středu – jinak by kóta minula souseda, který kryje jen část strany.
import { dot, leftNormal, type Vec2 } from '../geometry/index.ts';
import { facingEdges } from './edges.ts';
import {
  PIECE_SIDES,
  type DimPiece,
  type FacingEdge,
  type Obstacle,
  type PieceGap,
  type PiecePart,
  type PieceSide,
} from './types.ts';

/** Do této vzdálenosti se kus dotýká – kóta 0 se nekreslí. */
const TOUCH = 0.5;
/** Tak hluboký překryv se sousedem je ještě dotyk (mm); hlubší = kus je zasunutý (židle pod stolem). */
const OVERLAP = 5;
/** Dotyk rohem nebo bokem není překážka v cestě. */
const EDGE = 1;

/** Směr strany kusu v půdorysu (natočení 0 = čelo k −y). */
export function sideDirection(angle: number, side: PieceSide): Vec2 {
  const a = (angle * Math.PI) / 180;
  const ex = { x: Math.cos(a), y: Math.sin(a) };
  const ey = leftNormal(ex);
  const s = side === 'left' || side === 'front' ? -1 : 1;
  const axis = side === 'left' || side === 'right' ? ex : ey;
  return { x: axis.x * s, y: axis.y * s };
}

/** Hrana v osách směru: t = napříč, s = po směru. */
interface Line {
  readonly t0: number;
  readonly t1: number;
  readonly s0: number;
  readonly s1: number;
}

function along(e: FacingEdge, d: Vec2, t: Vec2): Line {
  const [p, q] = dot(e.a, t) <= dot(e.b, t) ? [e.a, e.b] : [e.b, e.a];
  return { t0: dot(p, t), t1: dot(q, t), s0: dot(p, d), s1: dot(q, d) };
}

const at = (l: Line, t: number) => l.s0 + ((l.s1 - l.s0) * (t - l.t0)) / (l.t1 - l.t0 || 1);

interface Near {
  readonly s: number;
  /** Největší vzdálenost ve společné šířce (u rovnoběžných stejná jako `s`). */
  readonly far: number;
  readonly lo: number;
  readonly hi: number;
  /** Poloha strany kusu po směru v místě měření. */
  readonly own: number;
}

/** Nejmenší vzdálenost hrany kusu a hrany překážky v jejich společné šířce; null = míjejí se. */
function between(own: Line, other: Line): Near | null {
  if (Math.min(own.t1 - EDGE, other.t1) - Math.max(own.t0 + EDGE, other.t0) <= 1e-6) return null;
  // Měří se až do rohu: u šikmé překážky je nejbližší právě on.
  const lo = Math.max(own.t0, other.t0);
  const hi = Math.min(own.t1, other.t1);
  const a = at(other, lo) - at(own, lo);
  const b = at(other, hi) - at(own, hi);
  if (Math.abs(a - b) < 0.01) return { s: a, far: a, lo, hi, own: at(own, (lo + hi) / 2) };
  const t = a < b ? lo : hi;
  return { s: Math.min(a, b), far: Math.max(a, b), lo: t, hi: t, own: at(own, t) };
}

type Verdict = 'free' | 'touch' | 'passed';

/** Je překážka před kusem, dotýká se ho, nebo je už za jeho stranou? */
function verdict(p: DimPiece, o: Obstacle, n: Near, depth: number): Verdict {
  const { s } = n;
  if (p.line) {
    if (s > Math.max(TOUCH, o.near ?? 0)) return 'free';
    // Osa leží na líci stěny nebo jí prochází: za ni se neměří. Trám nad sebou nebo přiložený se přeskočí.
    return o.near === undefined && n.far > -TOUCH ? 'touch' : 'passed';
  }
  if (s > TOUCH) return 'free';
  // Kresba a hrany bez hmoty (čára, deska) cestu nezastaví: šrafa má hned na hraně často čáru.
  if (o.near !== undefined) return 'passed';
  const { kind } = o.target;
  const reach = kind === 'wall' ? depth : kind === 'host' || kind === 'roof' ? Infinity : OVERLAP;
  return s > -reach ? 'touch' : 'passed';
}

interface Best extends Near {
  readonly o: Obstacle;
}

/** Bližší vyhrává; při shodě stěna před nábytkem (líc má přednost), pak širší společná část. */
function closer(a: Best, b: Best | null): boolean {
  if (!b) return true;
  if (Math.abs(a.s - b.s) >= TOUCH) return a.s < b.s;
  const wall = (x: Best) => (x.o.target.kind === 'wall' ? 1 : 0);
  return wall(a) !== wall(b) ? wall(a) > wall(b) : a.hi - a.lo > b.hi - b.lo + 1e-6;
}

/** Sousední stupně mají ke stěně stejně daleko: kóta patří doprostřed celé společné hrany. */
const continues = (a: Best, b: Best) =>
  a.o === b.o && Math.abs(a.s - b.s) < TOUCH && a.hi > a.lo && b.hi > b.lo && Math.abs(b.lo - a.hi) < EDGE;

const sees = (p: PiecePart, o: Obstacle) => !o.z || Math.min(p.z1, o.z[1]) - Math.max(p.z0, o.z[0]) > 1;

/** Hrana kusu ve směru měření, část, které patří, a hloubka té části. */
interface OwnLine extends Line {
  readonly part: PiecePart;
  readonly depth: number;
}

/** Hrany po částech kusu; vnější obrys je jedna skupina. */
function ownLines(p: DimPiece, d: Vec2, t: Vec2): OwnLine[][] {
  const groups = p.parts.map((part) => {
    const ds = part.outline.map((q) => dot(q, d));
    const depth = Math.max(...ds) - Math.min(...ds);
    return facingEdges(part.outline)
      .filter((e) => dot(e.n, d) > 1e-3)
      .map((e): OwnLine => ({ ...along(e, d, t), part, depth }));
  });
  return p.outer ? [withoutPockets(outerLines(groups.flat()))] : groups;
}

/** Stěna hlouběji pod obrysem (mm) je uvnitř (zrcadlo, podpora podesty), ne dotyk ze strany. */
const INSIDE = 500;

/** Bez hran v kapse (zrcadlo mezi rameny): po obou stranách je obrys dál, dovnitř kapsy se neměří. */
function withoutPockets(own: readonly OwnLine[]): OwnLine[] {
  const top = (l: Line) => Math.max(l.s0, l.s1);
  const further = (l: Line, side: readonly Line[]) => side.some((x) => top(x) > top(l) + TOUCH);
  return own
    .filter((l, i) => !further(l, own.slice(0, i)) || !further(l, own.slice(i + 1)))
    .map((l) => ({ ...l, depth: Math.min(l.depth, INSIDE) }));
}

/** Jen vnější obrys: v každém místě šířky nejvzdálenější hrana. */
function outerLines(own: readonly OwnLine[]): OwnLine[] {
  const ts = [...new Set(own.flatMap((l) => [l.t0, l.t1]))].sort((a, b) => a - b);
  return ts.slice(1).flatMap((t1, i) => {
    const t0 = ts[i] as number;
    const mid = (t0 + t1) / 2;
    const over = own.filter((l) => l.t0 < mid && l.t1 > mid);
    if (t1 - t0 < 1e-3 || !over.length) return [];
    const top = over.reduce((a, b) => (at(b, mid) > at(a, mid) ? b : a));
    return [{ ...top, t0, t1, s0: at(top, t0), s1: at(top, t1) }];
  });
}

function sideGap(p: DimPiece, side: PieceSide, obstacles: readonly Obstacle[]): PieceGap | null {
  const d = sideDirection(p.angle, side);
  const t = leftNormal(d);
  let best = null as Best | null;
  for (const own of ownLines(p, d, t)) {
    for (const o of obstacles) {
      for (const e of o.edges) {
        if (dot(e.n, d) > -1e-3) continue;
        const line = along(e, d, t);
        for (const mine of own) {
          if (!sees(mine.part, o)) continue;
          const n = between(mine, line);
          const v = n && verdict(p, o, n, mine.depth);
          if (!n || v === 'passed') continue;
          if (v === 'touch') return null;
          const next: Best = { ...n, o };
          if (p.outer && best && continues(best, next)) best = { ...best, hi: next.hi };
          else if (closer(next, best)) best = next;
        }
      }
    }
  }
  return best && gapOf(best, side, d, t);
}

function gapOf(b: Best, side: PieceSide, dir: Vec2, t: Vec2): PieceGap {
  const mid = (b.lo + b.hi) / 2;
  const point = (s: number): Vec2 => ({ x: dir.x * s + t.x * mid, y: dir.y * s + t.y * mid });
  return {
    side,
    value: b.s,
    from: point(b.own),
    to: point(b.own + b.s),
    dir,
    other: b.o.target,
    span: [b.lo - mid, b.hi - mid],
  };
}

/** Odstupy kusu; strana, na které se kus něčeho dotýká nebo nic není, chybí. */
export function pieceGaps(p: DimPiece, obstacles: readonly Obstacle[]): PieceGap[] {
  return PIECE_SIDES.flatMap((side) => sideGap(p, side, obstacles) ?? []);
}

/** Vektor posunu kusu, aby odstup měl hodnotu `value` (soused stojí, základ 25). */
export const gapShift = (g: PieceGap, value: number): Vec2 => ({
  x: g.dir.x * (g.value - value),
  y: g.dir.y * (g.value - value),
});
