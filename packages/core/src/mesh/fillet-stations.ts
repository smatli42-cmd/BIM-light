// Průřezy zaoblení podél spoje (STAV-tvary-3d J): v rovinách kolmých ke spoji se hledá koule dotýkající se obou těles.
// Vypouklý roh koule obejde vějířem rovin. V koutě, kam se nevejde, se oba úseky protáhnou do pokosu. V koutě tří těles
// končí koulí, která se dotýká všech tří.
import type { Vec3 } from '../covering/frame.ts';
import type { ClosestQuery } from './closest.ts';
import { ballGuess, findBall, intrudes, type Ball } from './fillet-ball.ts';
import type { SeamChain, SeamLink } from './fillet-seams.ts';
import { at } from './types.ts';
import { add, dist, dot, len, mix, sub, unit } from './vec.ts';

/** Průřez: střed koule, dotyky obou těles a bod spoje; `t` = směr spoje. */
export interface Section {
  readonly c: Vec3;
  readonly a: Vec3;
  readonly b: Vec3;
  readonly s: Vec3;
  readonly t: Vec3;
  /** Vějíř kolem rohu a pokos se nesmí vynechat. */
  readonly fixed?: boolean;
  /** Oblouk průřezu je hrana (pokos, konec na čele dílu). */
  readonly line?: boolean;
  /** Průřez v koutě tří těles: pořadí konce čáry. */
  readonly corner?: number;
}
export interface Strip {
  readonly pair: readonly [number, number];
  readonly sections: readonly Section[];
  readonly closed: boolean;
  /** Koule se do spoje nevešla. */
  readonly tight: boolean;
}

interface Plane {
  readonly s: Vec3;
  readonly t: Vec3;
  readonly link: SeamLink;
  readonly fixed?: boolean;
  /** Kout: koule se do něj nevejde, sousední úseky se tu potkají v pokosu. */
  readonly nook?: boolean;
}

const FAN = (10 * Math.PI) / 180;
const angle = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
/** Směr mezi dvěma jednotkovými směry. */
function between(a: Vec3, b: Vec3, k: number): Vec3 {
  const w = angle(a, b);
  if (w < 1e-4) return a;
  return unit(add(add({ x: 0, y: 0, z: 0 }, a, Math.sin((1 - k) * w)), b, Math.sin(k * w)));
}

/** Roviny řezu podél čáry: v bodech, u ostrých rohů vějíř a mezi nimi nejvýš po `step`. */
function planesOf(chain: SeamChain, step: number): Plane[] {
  const { points, links, ends } = chain;
  const n = points.length;
  const dirs = links.map((_, i) => unit(sub(at(points, (i + 1) % n), at(points, i))));
  const out: Plane[] = [];
  /** Kout: čára se láme na stranu, kde leží koule. */
  const nookAt = (i: number): boolean => {
    const [l, m] = [links[ends ? i - 1 : (i + n - 1) % n], links[i]];
    if (!l || !m) return false;
    const [t0, t1] = [at(dirs, links.indexOf(l)), at(dirs, links.indexOf(m))];
    return angle(t0, t1) > 1.2 * FAN && dot(t1, add(l.n[0], l.n[1])) > 0;
  };
  const corner = (i: number, before: number, after: number) => {
    const [t0, t1, s] = [at(dirs, before), at(dirs, after), at(points, i)];
    const turn = angle(t0, t1);
    const count = turn > 1.2 * FAN ? Math.ceil(turn / FAN) : 0;
    if (nookAt(i)) {
      out.push({ s, t: between(t0, t1, 0.5), link: at(links, after), nook: true });
      return;
    }
    if (!count) out.push({ s, t: between(t0, t1, 0.5), link: at(links, after) });
    for (let k = 0; count && k <= count; k++)
      out.push({
        s,
        t: between(t0, t1, k / count),
        link: at(links, 2 * k < count ? before : after),
        fixed: true,
      });
  };
  const span = (i: number) => {
    const [p, q] = [at(points, i), at(points, (i + 1) % n)];
    // Mezi dvěma kouty může být místo pro kouli jen uprostřed.
    const tight = nookAt(i) && nookAt((i + 1) % n);
    const count = tight ? 8 * Math.ceil(dist(p, q) / step / 8) : Math.ceil(dist(p, q) / step);
    for (let k = 1; k < count; k++) out.push({ s: mix(p, q, k / count), t: at(dirs, i), link: at(links, i) });
  };
  const capped = (i: number, link: number, face?: Vec3): void => {
    const t = at(dirs, link);
    const own =
      face && Math.abs(dot(face, t)) > 0.3 ? add({ x: 0, y: 0, z: 0 }, face, Math.sign(dot(face, t))) : t;
    out.push({ s: at(points, i), t: own, link: at(links, link), fixed: true });
  };
  if (ends) capped(0, 0, ends[0].face);
  else corner(0, links.length - 1, 0);
  links.forEach((_, i) => {
    span(i);
    if (i + 1 < links.length) corner(i + 1, i, i + 1);
  });
  if (ends) capped(n - 1, links.length - 1, ends[1].face);
  return out;
}

/** Průřez v rovině; null = koule se tam nevejde. */
function sectionAt(
  p: Plane,
  r: number,
  bodies: readonly ClosestQuery[],
  last: Section | null,
): Section | null {
  const starts = [ballGuess(p.s, r, p.link.n, p.t), ...(last ? [last.c] : [])];
  for (const start of starts) {
    const ball = findBall(start, r, bodies, { p: p.s, n: p.t });
    if (!ball) continue;
    const [a, b] = [at(ball.on, 0), at(ball.on, 1)];
    const out = add(p.link.n[0], p.link.n[1]);
    // Koule, která se opřela o vzdálenější část tělesa, do tohohle místa spoje nepatří.
    const guess = dist(at(starts, 0), p.s);
    if (
      dist(ball.c, p.s) > (guess < 3 * r ? 1.7 * guess : 6 * r) ||
      (len(out) > 0.1 && dot(sub(ball.c, p.s), out) < 0)
    )
      continue;
    return { c: ball.c, a, b, s: p.s, t: p.t, ...(p.fixed && { fixed: true }) };
  }
  return null;
}

/** Jde průřez `y` po směru spoje za průřezem `x`? */
function follows(x: Section, y: Section, slack: number): boolean {
  const t = unit(add(x.t, y.t));
  return (['c', 'a', 'b', 's'] as const).every((k) => dot(sub(y[k], x[k]), t) >= -slack);
}

/** Průřez posunutý ve směru spoje do roviny (bod, normála); body jsou nejvýš o `far` dál. */
function slid(x: Section, p: Vec3, n: Vec3, far: number): Section | null {
  const k = dot(x.t, n);
  if (Math.abs(k) < 0.15) return null;
  const move = (v: Vec3) => add(v, x.t, dot(sub(p, v), n) / k);
  const out = { ...x, c: move(x.c), a: move(x.a), b: move(x.b), s: p, fixed: true };
  return dist(out.c, x.c) > far ? null : out;
}

/** Pokos dvou úseků v koutě mezi nimi; bez kouta se spojí přímo. */
function mitre(x: Section, y: Section, gap: readonly Plane[], r: number): Section[] | null {
  const nooks = gap.filter((p) => p.nook);
  // Mezi dva kouty se koule nevešla vůbec.
  if (nooks.length > 1) return null;
  const s = nooks[0]?.s;
  if (!s) return dist(x.s, y.s) < 4 * r ? [] : null;
  const n = unit(add(x.t, y.t));
  const [p, q] = [slid(x, s, n, 4 * r), slid(y, s, n, 4 * r)];
  if (!p || !q) return null;
  return [{ ...p, c: mix(p.c, q.c, 0.5), a: mix(p.a, q.a, 0.5), b: mix(p.b, q.b, 0.5), t: n, line: true }];
}

/** Vynechá průřezy, které leží na spojnici sousedů. */
function thinned(list: readonly Section[], closed: boolean): Section[] {
  const out: Section[] = [];
  let skipped: Section[] = [];
  const onLine = (a: Section, b: Section, x: Section) => {
    const l = dist(a.s, b.s) || 1;
    const k = dist(a.s, x.s) / l;
    return (['c', 'a', 'b', 's'] as const).every((f) => dist(mix(a[f], b[f], k), x[f]) < 0.03);
  };
  list.forEach((x, i) => {
    const [prev, next] = [out.at(-1), list[i + 1]];
    if (prev && next && !x.fixed && [...skipped, x].every((y) => onLine(prev, next, y))) {
      skipped.push(x);
      return;
    }
    skipped = [];
    out.push(x);
  });
  return closed && out.length < 3 ? [...list] : out;
}

export interface CornerBall extends Ball {
  readonly vertex: number;
  readonly trio: readonly number[];
}

/** Průřezy zaoblení podél jedné čáry; `corners` = koule v koutech tří těles. */
export function stripOf(
  chain: SeamChain,
  r: number,
  bodies: readonly ClosestQuery[],
  corners: ReadonlyMap<number, CornerBall>,
): Strip {
  const [i, j] = chain.pair;
  const own = [at(bodies, i), at(bodies, j)];
  const closed = !chain.ends;
  const planes = planesOf(chain, Math.max(4, r));
  const blocked = chain.ends?.flatMap(({ vertex }) => {
    const c = corners.get(vertex);
    return c ? c.trio.filter((k) => k !== i && k !== j).map((k) => at(bodies, k)) : [];
  });
  const base = { pair: chain.pair, closed };
  const good: Placed[] = [];
  let last: Section | null = null;
  planes.forEach((p, k) => {
    const x = p.nook ? null : sectionAt(p, r, own, last);
    if (!x || blocked?.some((b) => intrudes(x.c, r, b))) return;
    if (last && !follows(last, x, 0.02 * r)) return;
    good.push({ x, at: k });
    last = x;
  });
  const { sections, tight } = bridged(good, planes, closed, r);
  // Krátký úsek mezi dvěma kouty: koule se kutálí rovnou z jednoho do druhého.
  const balls = chain.ends?.map((e) => corners.get(e.vertex)) ?? [];
  const between = balls.length === 2 && balls.every((x) => x);
  if (!sections.length && !between) return { ...base, sections, tight: lengthOf(chain) > r };
  const open = !closed && closeEnds(sections, planes, balls, chain, r);
  return { ...base, sections: thinned(sections, closed), tight: tight || open };
}

const lengthOf = ({ points }: SeamChain) =>
  points.slice(1).reduce((sum, p, i) => sum + dist(p, at(points, i)), 0);

interface Placed {
  readonly x: Section;
  /** Pořadí roviny. */
  readonly at: number;
}

/** Průřezy s pokosy v místech, kam se koule nevešla. */
function bridged(good: readonly Placed[], planes: readonly Plane[], closed: boolean, r: number) {
  const sections: Section[] = [];
  let tight = false;
  const n = planes.length;
  good.forEach(({ x, at: k }, m) => {
    const prev = m ? good[m - 1] : closed ? good.at(-1) : undefined;
    const from = (prev?.at ?? 0) - (m ? 0 : n);
    if (prev && k - from > 1 && good.length > 1) {
      const gap = range(from + 1, k).map((q) => at(planes, (q + n) % n));
      const add = mitre(prev.x, x, gap, r);
      if (add) sections.push(...add);
      else tight = true;
    }
    sections.push(x);
  });
  return { sections, tight };
}

const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);

/** Dotáhne konce: v koutě na společnou kouli, jinak do roviny konce spoje. Vrací, jestli se zaoblení nevešlo. */
function closeEnds(
  out: Section[],
  planes: readonly Plane[],
  balls: readonly (CornerBall | undefined)[],
  chain: SeamChain,
  r: number,
): boolean {
  let tight = false;
  chain.ends?.forEach((end, e) => {
    const [x, p] = [e ? out.at(-1) : out[0], at(planes, e ? planes.length - 1 : 0)];
    const put = (s: Section) => (e ? out.push(s) : out.unshift(s));
    const ball = balls[e];
    if (ball) {
      // Průřez těsně u kouta by udělal jen jehly.
      if (x && x.corner === undefined && out.length > 1 && dist(x.c, ball.c) < 0.05 * r)
        out.splice(e ? -1 : 0, 1);
      const on = (k: number) => at(ball.on, ball.trio.indexOf(k));
      put({
        c: ball.c,
        a: on(chain.pair[0]),
        b: on(chain.pair[1]),
        s: p.s,
        t: x?.t ?? p.t,
        fixed: true,
        corner: e,
      });
      return;
    }
    if (!x) return;
    if (dist(x.s, p.s) < 1e-6) {
      out[e ? out.length - 1 : 0] = { ...x, line: true };
      return;
    }
    const s = slid(x, end.face ? p.s : add(p.s, x.t, e ? 0.5 : -0.5), end.face ? p.t : x.t, 5 * r);
    if (s) put({ ...s, line: true });
    else tight = true;
  });
  return tight;
}
