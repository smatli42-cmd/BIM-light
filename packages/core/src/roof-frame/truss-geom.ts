// Společné výpočty plných vazeb generátoru krovu (stojatá i ležatá stolice): průsečík roviny střechy
// s přímkou v půdorysu, body a posuny, strana vazby a párové kleštiny krokev – krokev.
import { dot, type Vec2 } from '../geometry/index.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import { section, type FrameCtx, type MemberSpec, type P3 } from './spec.ts';

export const DEG = 180 / Math.PI;

/** Parametr τ podél přímky base + dir·τ, kde rovina e (posunutá o `up` nahoru) dosáhne výšky z. */
export function at(ctx: FrameCtx, e: EdgeLine, base: Vec2, dir: Vec2, z: number, up: number): number | null {
  const dn = dot(e.n, dir);
  if (e.tan < 1e-6 || Math.abs(dn) < 1e-6) return null;
  const k = e.c + (z - ctx.g.refZ - e.lift - up) / e.tan;
  return (k - dot(e.n, base)) / dn;
}

export const pt = (b: Vec2, d: Vec2, t: number, z: number): P3 => ({
  x: b.x + d.x * t,
  y: b.y + d.y * t,
  z,
});
export const shift = (p: P3, d: Vec2, k: number): P3 => ({ x: p.x + d.x * k, y: p.y + d.y * k, z: p.z });

export interface Side {
  readonly e: EdgeLine;
  /** Směr od hřebene k okapu v půdorysu. */
  readonly out: Vec2;
  readonly tag: string;
}

/** Jedna plná vazba: stanice na hřebeni, směr hřebene, klíč, výška podlaží, vaznic a dolních kleštin. */
export interface TrussAt {
  readonly ctx: FrameCtx;
  readonly q: Vec2;
  readonly d: Vec2;
  readonly key: string;
  readonly e0: number;
  readonly zp: number;
  readonly zl: number;
  /** Kolik hřebene zbývá od vazby proti směru d a ve směru d (mm) – pásky nesmí přes konec vaznice. */
  readonly room: readonly [number, number];
}

/**
 * Párové kleštiny přes obě roviny ve výšce osy z – od horního líce krokve k hornímu líci protější krokve,
 * po bocích prvku široké `width` (krokev nebo sloupek); `tag` odliší horní (u) a dolní (k) kleštiny.
 */
export function pairAcross(
  c: TrussAt,
  sides: readonly Side[],
  z: number,
  width: number,
  tag: string,
): MemberSpec[] {
  const { ctx, q, d, key } = c;
  const rafter = section(ctx, ctx.s.rafterTypeId);
  const collar = section(ctx, ctx.s.collarTypeId);
  const ends = sides.map((s) => {
    const sec = rafter.height * Math.sqrt(1 + s.e.tan * s.e.tan);
    const t = at(ctx, s.e, q, s.out, z, sec);
    return t === null ? null : { p: pt(q, s.out, t, z), angle: 90 - Math.atan(s.e.tan) * DEG };
  });
  const [a, b] = ends;
  if (!a || !b) return [];
  const k = width / 2 + collar.width / 2;
  return [k, -k].map((off, i) => ({
    key: `${key}${tag}${i ? 'L' : 'R'}`,
    role: 'collar' as const,
    typeId: ctx.s.collarTypeId,
    start: shift(a.p, d, off),
    end: shift(b.p, d, off),
    vAlign: 'center' as const,
    hAlign: 'center' as const,
    startCut: { kind: 'angle' as const, angle: a.angle },
    endCut: { kind: 'angle' as const, angle: -b.angle },
  }));
}
