// Výstupní čára ramene se zabíhavými stupni (S4a, ČSN 73 4130): přímé úseky posunuté od osy o `offset`
// a v každém lomu oblouk se středem ve vnitřním rohu ramene (zakřivená výstupní čára), tečně navazující
// na přímé úseky. Na ní se měří šířka stupně b (délka po čáře). Poloha čáry: u zakřivených ramen podle
// průchodné šířky od vnějšího okraje (300 / 400 / třetina / osa) – `walklineFromOuter`.
import { add, angleOf, cross, dist, dot, leftNormal, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { offsetPolyline } from '../railing/offset.ts';

/**
 * Vzdálenost výstupní čáry od vnějšího okraje zakřiveného ramene (ČSN 73 4130 čl. o výstupní čáře, citováno
 * podle Dashöfer „Technické požadavky na výstavbu“ 7/6/1 a estav.cz – hodnoty k ověření v textu normy):
 * šířka do 900 → 300 mm, do 1200 → 400 mm, do 1800 → třetina šířky, širší → v ose.
 */
export function walklineFromOuter(width: number): number {
  if (width <= 900) return Math.min(300, width / 2);
  if (width <= 1200) return 400;
  if (width < 1800) return width / 3;
  return width / 2;
}

export type WalkPart =
  | { readonly kind: 'line'; readonly a: Vec2; readonly b: Vec2; readonly len: number }
  | {
      readonly kind: 'arc';
      readonly c: Vec2;
      readonly r: number;
      readonly a0: number;
      readonly sweep: number;
      readonly len: number;
    };

/** Lom ramene se zabíhavými stupni. */
export interface WalkTurn {
  /** Index vrcholu osy ramene. */
  readonly vertex: number;
  /** Strana otočení: 1 = doleva, −1 = doprava (vnitřní okraj je na této straně). */
  readonly side: 1 | -1;
  /** Úsek oblouku na výstupní čáře (délky od začátku). */
  readonly from: number;
  readonly to: number;
}

export interface Walk {
  readonly parts: readonly WalkPart[];
  readonly length: number;
  readonly turns: readonly WalkTurn[];
  /** Posun výstupní čáry od osy (kladně doleva). */
  readonly offset: number;
}

const turnAngle = (a: Vec2, b: Vec2) => Math.atan2(cross(a, b), dot(a, b));

/** Výstupní čára ramene z osy (lomená, bez podest) a šířky; chyba, když se oblouk do úseku nevejde. */
export function buildWalk(center: readonly Vec2[], width: number): Walk | string {
  const dirs = center.slice(1).map((p, i) => norm(sub(p, center[i] as Vec2)));
  const angles = dirs.slice(1).map((d, i) => turnAngle(dirs[i] as Vec2, d));
  const sides = angles.filter((a) => Math.abs(a) > 1e-6).map((a) => Math.sign(a));
  const same = sides.every((s) => s === sides[0]);
  const e =
    same && sides.length ? -(sides[0] as number) * Math.max(0, width / 2 - walklineFromOuter(width)) : 0;
  const inner = { 1: offsetPolyline(center, width / 2), [-1]: offsetPolyline(center, -width / 2) };
  const parts: WalkPart[] = [];
  const turns: WalkTurn[] = [];
  let cur = add(center[0] as Vec2, mul(leftNormal(dirs[0] as Vec2), e));
  let length = 0;
  const line = (b: Vec2, i: number): string | null => {
    if (dot(sub(b, cur), dirs[i] as Vec2) < -0.5) return `Úsek ${i + 1} je pro zabíhavé stupně krátký`;
    const len = dist(cur, b);
    if (len > 1e-6) parts.push({ kind: 'line', a: cur, b, len });
    length += len;
    cur = b;
    return null;
  };
  for (let j = 1; j < center.length - 1; j++) {
    const th = angles[j - 1] as number;
    if (Math.abs(th) <= 1e-6) continue;
    const side = th > 0 ? 1 : -1;
    const c = inner[side][j] as Vec2;
    const k = e - (side * width) / 2;
    const t1 = add(c, mul(leftNormal(dirs[j - 1] as Vec2), k));
    const t2 = add(c, mul(leftNormal(dirs[j] as Vec2), k));
    const err = line(t1, j - 1);
    if (err) return err;
    const r = Math.abs(k);
    turns.push({ vertex: j, side, from: length, to: length + r * Math.abs(th) });
    parts.push({ kind: 'arc', c, r, a0: angleOf(sub(t1, c)), sweep: th, len: r * Math.abs(th) });
    length += r * Math.abs(th);
    cur = t2;
  }
  const last = dirs.length - 1;
  const err = line(add(center[center.length - 1] as Vec2, mul(leftNormal(dirs[last] as Vec2), e)), last);
  if (err) return err;
  return { parts, length, turns, offset: e };
}

/** Bod a jednotková tečna výstupní čáry v délce s (za koncem prodlouží poslední úsek). */
export function walkAt(w: Walk, s: number): { p: Vec2; t: Vec2 } {
  let acc = 0;
  for (let i = 0; i < w.parts.length; i++) {
    const q = w.parts[i] as WalkPart;
    if (s <= acc + q.len + 1e-9 || i === w.parts.length - 1) {
      const u = s - acc;
      if (q.kind === 'line') {
        const t = norm(sub(q.b, q.a));
        return { p: add(q.a, mul(t, u)), t };
      }
      const a = q.a0 + Math.sign(q.sweep) * (u / q.r);
      const rad = { x: Math.cos(a), y: Math.sin(a) };
      const t = mul(leftNormal(rad), Math.sign(q.sweep));
      return { p: add(q.c, mul(rad, q.r)), t };
    }
    acc += q.len;
  }
  return { p: { x: 0, y: 0 }, t: { x: 1, y: 0 } };
}

/** Body výstupní čáry mezi délkami s0 a s1 (oblouky po nejvýš 10°). */
export function sampleWalk(w: Walk, s0: number, s1: number): Vec2[] {
  const marks = new Set<number>([s0, s1]);
  let acc = 0;
  for (const q of w.parts) {
    const n = q.kind === 'arc' ? Math.max(1, Math.ceil(Math.abs(q.sweep) / (Math.PI / 18))) : 1;
    for (let k = 0; k <= n; k++) {
      const s = acc + (q.len * k) / n;
      if (s > s0 && s < s1) marks.add(s);
    }
    acc += q.len;
  }
  return [...marks].sort((a, b) => a - b).map((s) => walkAt(w, s).p);
}
