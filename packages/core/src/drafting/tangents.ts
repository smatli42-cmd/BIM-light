// Tečné konstrukce 2D kresby (ED3; AutoCAD CIRCLE › TTR, LINE s úchopem Tečna – Tečna): kružnice daného
// poloměru tečná ke dvěma čarám / obloukům a úsečka tečná ke dvěma kružnicím. Z více řešení vyhraje to, jehož
// body dotyku leží nejblíž místům kliknutí (AutoCAD).
import {
  add,
  arcData,
  dist,
  intersect,
  mul,
  norm,
  sub,
  type Carrier,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import { touchPoint } from './curves.ts';

const isRound = (e: Path) => e.kind === 'arc' && Math.abs(e.bulge) > 1e-9;

/** Nosné křivky vzdálené o `r` od čáry / oblouku (dvě rovnoběžky, nebo soustředné R ± r). */
function offsets(e: Path, r: number): Carrier[] {
  if (isRound(e)) {
    const a = arcData(e as Extract<Path, { kind: 'arc' }>);
    const out: Carrier[] = [{ kind: 'circle', c: a.center, r: a.radius + r }];
    if (Math.abs(a.radius - r) > 1e-6) out.push({ kind: 'circle', c: a.center, r: Math.abs(a.radius - r) });
    return out;
  }
  const d = norm(sub(e.end, e.start));
  const n = { x: -d.y, y: d.x };
  return [1, -1].map((s) => ({ kind: 'line', p: add(e.start, mul(n, s * r)), d }) as Carrier);
}

/** Střed kružnice poloměru `r` tečné k `a` i `b`, s dotyky nejblíž bodům `nearA`, `nearB`; null = nejde. */
export function circleTTR(a: Path, b: Path, r: number, nearA: Vec2, nearB: Vec2): Vec2 | null {
  if (!(r > 0)) return null;
  let best: { c: Vec2; score: number } | null = null;
  for (const ca of offsets(a, r))
    for (const cb of offsets(b, r))
      for (const c of intersect(ca, cb)) {
        const score = dist(touchPoint(a, c), nearA) + dist(touchPoint(b, c), nearB);
        if (!best || score < best.score) best = { c, score };
      }
  return best?.c ?? null;
}

export interface Circle {
  readonly c: Vec2;
  readonly r: number;
}

/** Úsečka tečná ke dvěma kružnicím (vnější i vnitřní tečny); vyhraje ta s dotyky nejblíž `nearA`, `nearB`. */
export function lineTT(a: Circle, b: Circle, nearA: Vec2, nearB: Vec2): [Vec2, Vec2] | null {
  const d = dist(a.c, b.c);
  if (d < 1e-9) return null;
  const u = mul(sub(b.c, a.c), 1 / d);
  let best: { p: [Vec2, Vec2]; score: number } | null = null;
  // s = +1 vnější tečny (stejná strana), −1 vnitřní (křížem).
  for (const s of [1, -1]) {
    const k = (a.r - s * b.r) / d;
    if (Math.abs(k) > 1) continue;
    const h = Math.sqrt(Math.max(0, 1 - k * k));
    for (const sign of [1, -1]) {
      const n = { x: u.x * k - sign * u.y * h, y: u.y * k + sign * u.x * h };
      const p: [Vec2, Vec2] = [add(a.c, mul(n, a.r)), add(b.c, mul(n, s * b.r))];
      if (dist(p[0], p[1]) < 1e-6) continue;
      const score = dist(p[0], nearA) + dist(p[1], nearB);
      if (!best || score < best.score) best = { p, score };
    }
  }
  return best?.p ?? null;
}
