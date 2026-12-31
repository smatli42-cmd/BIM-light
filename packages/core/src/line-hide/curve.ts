// Oblouk v kresbě je řada krátkých úseček; pro skrytí je to jedna čára (rozhodl Code 6). Navazující úsečky prvku se
// berou, dokud leží na téže kružnici – mírný lom rovných čar (šikmina, zalomená stěna) oblouk není.
import type { Vec2 } from '../geometry/index.ts';
import type { Seg } from '../section/hidden-once.ts';
import { SAME, segLength } from './edges.ts';

/** Největší lom mezi dvěma úsečkami oblouku (rad): značky kreslí kružnici nejméně ze 24 dílků. */
const MAX_TURN = (16 * Math.PI) / 180;
const MIN_TURN = 1e-4;
/** Kratší řada není oblouk. */
const MIN_SEGS = 4;

const near = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y) <= SAME;

/** Lom na konci `a` do začátku `b` (rad). */
function turn(a: Seg, b: Seg): number {
  const [ux, uy] = [a[1].x - a[0].x, a[1].y - a[0].y];
  const [vx, vy] = [b[1].x - b[0].x, b[1].y - b[0].y];
  return Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy));
}

/** Další úsečka za koncem `s`, která se mírně lomí. */
function nextOf(s: Seg, all: readonly Seg[], ok: (q: Vec2) => boolean): Seg | null {
  for (const c of all)
    for (const o of [c, [c[1], c[0]] as const])
      if (near(o[0], s[1]) && !near(o[1], s[0])) {
        const t = turn(s, o);
        if (t > MIN_TURN && t <= MAX_TURN && ok(o[1])) return o;
      }
  return null;
}

/** Podmínka „bod leží na kružnici třemi body“; krajní bod oblouku smí ležet na tětivě mřížky. */
function onCircle(a: Vec2, b: Vec2, c: Vec2): ((q: Vec2) => boolean) | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-6) return null;
  const [A, B, C] = [a, b, c].map((p) => p.x * p.x + p.y * p.y) as [number, number, number];
  const o = {
    x: (A * (b.y - c.y) + B * (c.y - a.y) + C * (a.y - b.y)) / d,
    y: (A * (c.x - b.x) + B * (a.x - c.x) + C * (b.x - a.x)) / d,
  };
  const r = Math.hypot(a.x - o.x, a.y - o.y);
  const dip = r * (1 - Math.cos(MAX_TURN / 2));
  return (q) => {
    const x = Math.hypot(q.x - o.x, q.y - o.y);
    return x >= r - Math.min(dip, 1) - SAME && x <= r + SAME;
  };
}

const back = (s: Seg): Seg => [s[1], s[0]];
const any = () => true;

/** Řada úseček kolem `s` po kružnici `ok`, od začátku do konce. */
function walk(s: Seg, all: readonly Seg[], ok: (q: Vec2) => boolean): Seg[] {
  const run = (from: Seg): Seg[] => {
    const out: Seg[] = [];
    for (let cur = nextOf(from, all, ok); cur && out.length < all.length; cur = nextOf(cur, all, ok)) {
      out.push(cur);
      if (near(cur[1], s[0]) || near(cur[1], s[1])) break;
    }
    return out;
  };
  const ahead = run(s);
  const closed = ahead.length > 0 && near((ahead.at(-1) as Seg)[1], s[0]);
  const before = closed ? [] : run(back(s)).map(back).reverse();
  return [...before, s, ...ahead];
}

/** Úsečky oblouku, na kterém `s` leží (`all` = hrany téhož prvku); rovná čára = jen ona sama. */
export function curveAround(s: Seg, all: readonly Seg[]): readonly Seg[] {
  if (segLength(s) < SAME) return [s];
  const next = nextOf(s, all, any);
  const prev = nextOf(back(s), all, any);
  if (!next && !prev) return [s];
  // Krajní tětiva je kratší a kružnici neurčí přesně, proto se zkouší i dvojice o krok vedle.
  const after = next && nextOf(next, all, any);
  const before = prev && nextOf(prev, all, any);
  const triples: (readonly [Vec2, Vec2, Vec2] | null)[] = [
    prev && next && [prev[1], s[0], s[1]],
    next && [s[0], s[1], next[1]],
    prev && [prev[1], s[0], s[1]],
    next && after && [s[1], next[1], after[1]],
    prev && before && [s[0], prev[1], before[1]],
  ];
  const runs = triples.flatMap((t) => {
    const ok = t && onCircle(...t);
    return ok && ok(s[0]) && ok(s[1]) ? [walk(s, all, ok)] : [];
  });
  const best = runs.sort((a, b) => b.length - a.length)[0];
  return best && best.length >= MIN_SEGS ? best : [s];
}
