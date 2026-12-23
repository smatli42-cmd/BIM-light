// Slučování kusů desky (RD-43): rychlejší hledání musí dát přesně stejné kusy jako hledání od začátku.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { triangulate } from '../roof/triangulate.ts';
import { rng } from '../standards/fuzz.ts';
import { isConvex, mergeConvex } from './plate.ts';

const same = (a: Vec2, b: Vec2) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;

function joined(p: readonly Vec2[], q: readonly Vec2[]): Vec2[] | null {
  for (let i = 0; i < p.length; i++)
    for (let j = 0; j < q.length; j++) {
      const [a, b] = [p[i] as Vec2, p[(i + 1) % p.length] as Vec2];
      if (!same(q[j] as Vec2, b) || !same(q[(j + 1) % q.length] as Vec2, a)) continue;
      const rest = (r: readonly Vec2[], from: number, n: number) =>
        Array.from({ length: n }, (_, k) => r[(from + k) % r.length] as Vec2);
      return [...rest(p, i + 1, p.length), ...rest(q, j + 2, q.length - 2)];
    }
  return null;
}

/** Vzor: po každém spojení se hledá znovu od první dvojice. */
function fromStart(parts: readonly (readonly Vec2[])[]): Vec2[][] {
  const out = parts.map((p) => [...p]);
  const step = (): boolean => {
    for (let i = 0; i < out.length; i++)
      for (let j = i + 1; j < out.length; j++) {
        const u = joined(out[i] as Vec2[], out[j] as Vec2[]);
        if (!u || !isConvex(u)) continue;
        out[i] = u;
        out.splice(j, 1);
        return true;
      }
    return false;
  };
  while (step());
  return out;
}

/** Hvězdicový obrys s náhodnými poloměry (střídá vypuklé a duté rohy). */
const star = (seed: number, n: number): Vec2[] => {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const [a, d] = [(2 * Math.PI * i) / n, 300 + Math.round(r() * 700)];
    return vec(Math.cos(a) * d, Math.sin(a) * d);
  });
};

describe('revize 2026-12-24 / RD-43: slučování kusů desky', () => {
  it('RD-43: stejné kusy ve stejném pořadí jako hledání od začátku', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const ring = star(seed, 5 + (seed % 26));
      const tris = triangulate(ring).map((t) => t.map((i) => ring[i] as Vec2));
      const want = fromStart(tris);
      expect(want.length, `semínko ${seed}`).toBeLessThan(tris.length);
      expect(mergeConvex(tris), `semínko ${seed}`).toEqual(want);
    }
  });
});
