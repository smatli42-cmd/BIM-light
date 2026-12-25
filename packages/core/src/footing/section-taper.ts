// Zkosené těleso základu v řezu a v pohledu: rovina řezu protne šikmé boky v lichoběžnících, za rovinou je vidět obrys.
import { clipRect, rect } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { lineIntervals, toFrame, type SectionFrame, type SectionPart } from '../section/frame.ts';
import type { FootingBody } from './outline.ts';
import { loftAt, type Loft } from './loft.ts';

const ringsAt = (l: Loft, z: number) => loftAt(l, z).flatMap((p) => [p.outer, ...p.holes]);

const clipped = (ring: readonly Vec2[], part: SectionPart, l: Loft): (readonly Vec2[])[] =>
  clipRect([{ outer: ring, holes: [] }], rect(part.u0, l.z0 - 1, part.u1, l.z1 + 1)).map((p) => p.outer);

/** Výšky, ve kterých hrana zkosení protne rovinu řezu – mezi nimi mají řezy rovné boky. */
function crossings(l: Loft, f: SectionFrame, part: SectionPart): number[] {
  const [low, high] = [ringsAt(l, l.z0).flat(), ringsAt(l, l.z1).flat()];
  const inner = low.flatMap((p, i) => {
    const [a, b] = [toFrame(f, p).d - part.d0, toFrame(f, high[i] ?? p).d - part.d0];
    return a * b < 0 ? [l.z0 + ((l.z1 - l.z0) * a) / (a - b)] : [];
  });
  return [...new Set([l.z0, ...inner, l.z1])].sort((x, y) => x - y);
}

/** Řez zkoseným tělesem: plochy v souřadnicích řezu (u, výška). */
export function taperCut(l: Loft, f: SectionFrame): (readonly Vec2[])[] {
  return f.parts.flatMap((part) => {
    // Rozsah úseku se ořízne až na hotové ploše, okraj úseku by jinak lichoběžník zkřivil.
    const whole = { ...f, parts: [{ ...part, u0: -Infinity, u1: Infinity }] };
    const zs = crossings(l, f, part);
    return zs.slice(1).flatMap((z1, i) => {
      const z0 = zs[i] as number;
      const h = z1 - z0;
      if (h < 0.01) return [];
      const at = (z: number) => lineIntervals(whole, ringsAt(l, z));
      const [low, high] = [at(z0 + h * 1e-6), at(z1 - h * 1e-6)];
      return low.flatMap(([a, b], k) => {
        const [c, d] = high[k] ?? [a, b];
        const ring = [
          { x: a, y: z0 },
          { x: b, y: z0 },
          { x: d, y: z1 },
          { x: c, y: z1 },
        ].map((p) => ({ x: Math.round(p.x * 1000) / 1000, y: p.y }));
        return clipped(ring, part, l);
      });
    });
  });
}

/** Obrys tělesa při pohledu za rovinou řezu. */
export function taperView(b: FootingBody, f: SectionFrame, part: SectionPart): (readonly Vec2[])[] {
  const range = (z: number) => {
    const us = ringsAt(b, z)
      .flat()
      .map((p) => toFrame(f, p).u);
    return [Math.min(...us), Math.max(...us)] as const;
  };
  const [[a, c], [d, e]] = [range(b.z0), range(b.z1)];
  const ring = [
    { x: a, y: b.z0 },
    { x: c, y: b.z0 },
    { x: e, y: b.z1 },
    { x: d, y: b.z1 },
  ];
  return clipped(ring, part, b);
}
