// Pomocné výpočty přichytávání v řezu (vyčleněno ze snap.ts): průsečík úseček a polární sledování.
import type { Vec2 } from '../geometry/index.ts';
import { inDirection } from '../snap/direction.ts';
import type { SectionSnapEdge, SectionSnapResult } from './snap.ts';

/** Průsečík dvou úseček (bez rovnoběžných), nebo null. */
export function segCross(e: SectionSnapEdge, g: SectionSnapEdge): Vec2 | null {
  const [r, q] = [
    { x: e.b.x - e.a.x, y: e.b.y - e.a.y },
    { x: g.b.x - g.a.x, y: g.b.y - g.a.y },
  ];
  const den = r.x * q.y - r.y * q.x;
  if (Math.abs(den) < 1e-9 * Math.hypot(r.x, r.y) * Math.hypot(q.x, q.y)) return null;
  const w = { x: g.a.x - e.a.x, y: g.a.y - e.a.y };
  const t = (w.x * q.y - w.y * q.x) / den;
  const u = (w.x * r.y - w.y * r.x) / den;
  const ok = (v: number) => v >= -1e-6 && v <= 1 + 1e-6;
  return ok(t) && ok(u) ? { x: e.a.x + r.x * t, y: e.a.y + r.y * t } : null;
}

/** Polární sledování v řezu (přesun a kopie 1): směr od základního bodu po krocích, dosah podle `inDirection`. */
export function polar(p: Vec2, from: Vec2, stepDeg: number, reach?: number): SectionSnapResult | null {
  const dx = p.x - from.x;
  const dy = p.y - from.y;
  const l = Math.hypot(dx, dy);
  if (l < 1e-6) return null;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const k = Math.round(deg / stepDeg) * stepDeg;
  if (!inDirection((Math.abs(deg - k) * Math.PI) / 180, l, reach)) return null;
  const a = (k * Math.PI) / 180;
  const len = Math.round(l / 10) * 10;
  const label =
    k % 180 === 0
      ? 'vodorovně'
      : k % 90 === 0
        ? 'svisle'
        : `${Math.abs(k) % 180 > 90 ? 180 - (Math.abs(k) % 180) : Math.abs(k) % 180}°`;
  return { point: { x: from.x + Math.cos(a) * len, y: from.y + Math.sin(a) * len }, label, snapped: false };
}
