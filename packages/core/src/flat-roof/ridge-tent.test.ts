// Rozháněcí klín (schválné chyby 30. 12. 2026): hřbet leží ve výšce nejvyššího místa povrchu pod ním, ať vede
// kterýmkoli směrem, a boky klesají zadaným spádem.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { ridgeTent } from './cones.ts';

const P = 'STAV-plocha-strecha P3 / rozháněcí klín';

describe(P, () => {
  it.each([
    ['po x', vec(1000, 500), vec(5000, 500)],
    ['po y', vec(1000, 500), vec(1000, 4500)],
    ['šikmo', vec(1000, 4000), vec(4000, 0)],
    ['šikmo opačně', vec(4000, 0), vec(1000, 4000)],
  ])(`${P}: hřbet %s`, (_name, a, b) => {
    // Povrch stoupá 2 % po x a 3 % po y.
    const base = (p: Vec2) => 0.02 * p.x + 0.03 * p.y;
    const t = ridgeTent({ kind: 'ridge', a, b, slope: 10 }, base, 0.02, 0);
    const at = (p: Vec2) => Math.min(...t.planes.map((l) => l.a * p.x + l.b * p.y + l.c));
    const top = Math.max(base(a), base(b));
    const mid = vec((a.x + b.x) / 2, (a.y + b.y) / 2);
    for (const p of [a, mid, b]) expect(at(p)).toBeCloseTo(top, 6);
    // 500 mm kolmo od hřbetu: o 50 mm níž na obě strany.
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const n = vec(-(b.y - a.y) / len, (b.x - a.x) / len);
    for (const s of [500, -500]) expect(at(vec(mid.x + n.x * s, mid.y + n.y * s))).toBeCloseTo(top - 50, 6);
  });
});
