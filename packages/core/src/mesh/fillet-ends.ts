// Průřez zaoblení a konce pruhu (STAV-tvary-3d J): v koutě tří těles končí pruh společnou koulí, jinak v rovině konce spoje.
import type { Vec3 } from '../covering/frame.ts';
import type { Ball } from './fillet-ball.ts';
import type { SeamChain, SeamLink } from './fillet-seams.ts';
import { at } from './types.ts';
import { add, dist, dot, sub, unit } from './vec.ts';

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
export interface Plane {
  readonly s: Vec3;
  readonly t: Vec3;
  readonly link: SeamLink;
  readonly fixed?: boolean;
  /** Kout: koule se do něj nevejde, sousední úseky se tu potkají v pokosu. */
  readonly nook?: boolean;
}

export interface Strip {
  readonly pair: readonly [number, number];
  readonly sections: readonly Section[];
  readonly closed: boolean;
  /** Koule se do spoje nevešla. */
  readonly tight: boolean;
}

export interface CornerBall extends Ball {
  readonly vertex: number;
  readonly trio: readonly number[];
}

/** Jde průřez `y` po směru spoje za průřezem `x`? */
export function follows(x: Section, y: Section, slack: number): boolean {
  const t = unit(add(x.t, y.t));
  return (['c', 'a', 'b', 's'] as const).every((k) => dot(sub(y[k], x[k]), t) >= -slack);
}

/** Průřez posunutý ve směru spoje do roviny (bod, normála); body jsou nejvýš o `far` dál. */
export function slid(x: Section, p: Vec3, n: Vec3, far: number): Section | null {
  const k = dot(x.t, n);
  if (Math.abs(k) < 0.15) return null;
  const move = (v: Vec3) => add(v, x.t, dot(sub(p, v), n) / k);
  const out = { ...x, c: move(x.c), a: move(x.a), b: move(x.b), s: p, fixed: true };
  return dist(out.c, x.c) > far ? null : out;
}

/** Dotáhne konce: v koutě na společnou kouli, jinak do roviny konce spoje. Vrací, jestli se zaoblení nevešlo. */
export function closeEnds(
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
