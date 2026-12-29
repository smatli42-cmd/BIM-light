// Rozklad na trojúhelníky: součet ploch = plocha obrysu (docs/revize/2026-12-29-zastarale-vysledky.md).
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';
import { rng } from '../standards/fuzz.ts';
import { triangulate } from './triangulate.ts';

const N = 'základ 1: tvar v rozkladu';
const ring = (...ps: [number, number][]): Vec2[] => ps.map(([x, y]) => ({ x, y }));
const total = (pts: readonly Vec2[]) =>
  triangulate(pts).reduce((s, t) => s + signedArea(t.map((i) => pts[i] as Vec2)), 0);
/** Každý trojúhelník proti směru hodin: převrácený by se v tělese počítal navíc. */
const upright = (pts: readonly Vec2[]) =>
  triangulate(pts).every((t) => signedArea(t.map((i) => pts[i] as Vec2)) > -1e-6);
const turned = (pts: Vec2[], k: number) => [...pts.slice(k), ...pts.slice(0, k)];

/** Pravoúhlý obrys ze sloupců různé výšky na hrubé mřížce – vnitřní rohy často leží přesně na úhlopříčkách. */
function steps(seed: number): Vec2[] {
  const r = rng(seed);
  const n = 2 + Math.floor(r() * 5);
  const top = Array.from({ length: n }, () => 1 + Math.floor(r() * 4));
  const pts = [
    { x: 0, y: 0 },
    { x: n * 100, y: 0 },
  ];
  for (let i = n - 1; i >= 0; i--)
    for (const x of [i + 1, i]) {
      const p = { x: x * 100, y: (top[i] as number) * 100 };
      const last = pts.at(-1) as Vec2;
      if (last.x !== p.x || last.y !== p.y) pts.push(p);
    }
  return pts;
}

describe(N, () => {
  it(`${N}: L s výřezem v polovině obou stran (vnitřní roh leží na úhlopříčce) neztratí zářez`, () => {
    const l = ring([0, 0], [4000, 0], [4000, 400], [2000, 400], [2000, 800], [0, 800]);
    for (let k = 0; k < l.length; k++) {
      expect(total(turned(l, k))).toBeCloseTo(2_400_000, 3);
      expect(upright(turned(l, k))).toBe(true);
    }
  });

  it(`${N}: stupňovité obrysy na mřížce mají plochu obrysu`, () => {
    for (let seed = 1; seed <= 400; seed++) {
      const pts = steps(seed);
      expect(total(pts), `semínko ${seed}`).toBeCloseTo(signedArea(pts), 3);
      expect(upright(pts)).toBe(true);
    }
  });
});
