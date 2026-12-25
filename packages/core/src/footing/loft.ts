// Zkosené těleso základu: jiný obrys dole a nahoře, mezi nimi rovné boky (návrh základů 3.8 a kap. 4, zkosený tvar).
// Obrysy dá libovolný výpočet pro jednu výšku (roh pasů, rozdíl s prostupem, průnik se spárou); tady se z nich složí
// kusy, ve kterých se vrcholy posouvají po přímce. Kde se tvar po výšce láme, kus se rozdělí.
import { polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { cleanRing } from './rings.ts';

type Shape = readonly PlanePolygon[];

export interface Loft {
  readonly z0: number;
  readonly z1: number;
  /** Obrys v `z0`. */
  readonly shape: Shape;
  /** Obrys v `z1` se stejným pořadím vrcholů; chybí = svislý hranol. */
  readonly top?: Shape;
}

/** Kusy víc obrysů najednou: všechny se lámou ve stejných výškách. */
export interface LoftGroup {
  readonly z0: number;
  readonly z1: number;
  readonly low: readonly Shape[];
  readonly high: readonly Shape[];
}

/** O kolik se smí vrchol odchýlit od přímky (mm). */
const TOL = 0.02;
/** Nejnižší kus (mm); výška zlomu se hledá s touto přesností. */
const THIN = 0.02;
/** Kolik výšek se nejvýš zkusí, než se zbytek vezme jako schody. */
const BUDGET = 600;

const ringsOf = (s: Shape) => s.flatMap((p) => [p.outer, ...p.holes]);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const round = (v: number) => Math.round(v * 1000) / 1000 + 0;

/** Obrys složený z vrcholů dvou stejně uspořádaných obrysů. */
const blend = (a: Shape, b: Shape, t: number): Shape => {
  const ring = (p: readonly Vec2[], q: readonly Vec2[]) =>
    p.map((v, i) => ({ x: mix(v.x, (q[i] as Vec2).x, t), y: mix(v.y, (q[i] as Vec2).y, t) }));
  return a.map((p, i) => {
    const q = b[i] as PlanePolygon;
    return { outer: ring(p.outer, q.outer), holes: p.holes.map((h, k) => ring(h, q.holes[k] ?? [])) };
  });
};

const rounded = (s: Shape): Shape => {
  const ring = (r: readonly Vec2[]) => r.map((p) => ({ x: round(p.x), y: round(p.y) }));
  return s.map((p) => ({ outer: ring(p.outer), holes: p.holes.map(ring) }));
};

/** Obrys tělesa ve výšce `z`. */
export const loftAt = (l: Loft, z: number): Shape =>
  l.top ? blend(l.shape, l.top, (z - l.z0) / (l.z1 - l.z0)) : l.shape;

/** Horní obrys (u hranolu stejný jako dolní). */
export const loftTop = (l: Pick<Loft, 'shape' | 'top'>): Shape => l.top ?? l.shape;

/** Kus tělesa mezi výškami. */
export const slicedLoft = (l: Loft, z0: number, z1: number): Loft =>
  l.top ? { z0, z1, shape: loftAt(l, z0), top: loftAt(l, z1) } : { z0, z1, shape: l.shape };

/** Objem v mm³: plocha se po výšce mění nejvýš kvadraticky, takže tři řezy dají přesnou hodnotu. */
export function loftVolume(l: Loft): number {
  const h = l.z1 - l.z0;
  if (!l.top) return polygonsArea(l.shape) * h;
  const mid = polygonsArea(blend(l.shape, l.top, 0.5));
  return (h / 6) * (polygonsArea(l.shape) + 4 * mid + polygonsArea(l.top));
}

/** Plocha boků (mm²); u zkosení ve skutečném sklonu. */
export function loftSides(l: Loft): number {
  const [low, high] = [ringsOf(l.shape), ringsOf(loftTop(l))];
  const h = l.z1 - l.z0;
  const area = (a: Vec2, b: Vec2, c: Vec2, d: Vec2) => {
    // Rovný čtyřúhelník a–b dole, d–c nahoře: polovina součinu úhlopříček.
    const [p, q] = [
      { x: c.x - a.x, y: c.y - a.y },
      { x: d.x - b.x, y: d.y - b.y },
    ];
    return Math.hypot((p.y - q.y) * h, (q.x - p.x) * h, p.x * q.y - p.y * q.x) / 2;
  };
  return low.reduce((sum, r, k) => {
    const t = high[k] ?? [];
    const next = (list: readonly Vec2[], i: number) => list[(i + 1) % list.length] as Vec2;
    return sum + r.reduce((s, p, i) => s + area(p, next(r, i), next(t, i), t[i] as Vec2), 0);
  }, 0);
}

/** Obrys `b` pootočený tak, aby jeho vrcholy ležely co nejblíž vrcholům `a`. */
function turned(a: readonly Vec2[], b: readonly Vec2[]): { ring: readonly Vec2[]; apart: number } | null {
  const n = a.length;
  if (b.length !== n) return null;
  let best = { k: 0, apart: Infinity };
  for (let k = 0; k < n; k++) {
    let apart = 0;
    for (let i = 0; i < n && apart < best.apart; i++) {
      const [p, q] = [a[i] as Vec2, b[(i + k) % n] as Vec2];
      apart += (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
    }
    if (apart < best.apart) best = { k, apart };
  }
  return { ring: [...b.slice(best.k), ...b.slice(0, best.k)], apart: best.apart };
}

/** Prvky `list` spárované s `want`, každý nejvýš jednou; null = nejde. */
function paired<T, U>(
  want: readonly T[],
  list: readonly T[],
  fit: (a: T, b: T) => { value: U; apart: number } | null,
): U[] | null {
  if (want.length !== list.length) return null;
  const left = [...list];
  const out: U[] = [];
  for (const a of want) {
    let best: { i: number; value: U; apart: number } | null = null;
    left.forEach((b, i) => {
      const f = fit(a, b);
      if (f && (!best || f.apart < best.apart)) best = { i, ...f };
    });
    const hit = best as { i: number; value: U; apart: number } | null;
    if (!hit) return null;
    left.splice(hit.i, 1);
    out.push(hit.value);
  }
  return out;
}

/** Obrys `b` uspořádaný jako `a`; null = mají jiný počet ploch, děr nebo vrcholů. */
export const alignedShape = (a: Shape, b: Shape): Shape | null =>
  paired(a, b, (p, q) => {
    const outer = turned(p.outer, q.outer);
    const holes = paired(p.holes, q.holes, (g, h) => {
      const t = turned(g, h);
      return t && { value: t.ring, apart: t.apart };
    });
    return outer && holes && { value: { outer: outer.ring, holes }, apart: outer.apart };
  });

const near = (a: Shape, b: Shape, tol = TOL): boolean => {
  const [ra, rb] = [ringsOf(a), ringsOf(b)];
  return ra.every((r, k) =>
    r.every((p, i) => {
      const q = rb[k]?.[i];
      return !!q && Math.abs(p.x - q.x) < tol && Math.abs(p.y - q.y) < tol;
    }),
  );
};

type At = (z: number) => readonly Shape[];

const alignAll = (a: readonly Shape[], b: readonly Shape[]): Shape[] | null => {
  const out = a.map((s, i) => alignedShape(s, b[i] ?? []));
  return out.includes(null) ? null : (out as Shape[]);
};
const nearAll = (a: readonly Shape[], b: readonly Shape[]) => a.every((s, i) => near(s, b[i] ?? []));
const blendAll = (a: readonly Shape[], b: readonly Shape[], t: number) =>
  a.map((s, i) => blend(s, b[i] ?? [], t));

/** Kus, ve kterém se vrcholy posouvají po přímce; null = uvnitř se tvar láme. */
function straight(z0: number, z1: number, at: At): LoftGroup | null {
  const h = z1 - z0;
  const a = at(z0 + h / 4);
  const b = alignAll(a, at(z1 - h / 4));
  if (!b) return null;
  const line = (z: number) => blendAll(a, b, (2 * (z - z0)) / h - 0.5);
  const fits = (z: number) => {
    const s = alignAll(a, at(z));
    return s && nearAll(s, line(z)) ? s : null;
  };
  const inset = Math.min(0.01, h / 1000);
  if (![(z0 + z1) / 2, z0 + inset, z1 - inset].every(fits)) return null;
  // Na kraji se může hrana ztratit (jehlan, roh dvou zkosení) – pak platí prodloužení přímky.
  const edge = (z: number, inside: number) => (fits(z + inside) ?? line(z)).map(rounded);
  return { z0, z1, low: edge(z0, h * 1e-6), high: edge(z1, -h * 1e-6) };
}

/** Dva kusy nad sebou jako jeden, když boky pokračují ve stejném sklonu. */
function joinedGroup(low: LoftGroup, high: LoftGroup): LoftGroup | null {
  const next = alignAll(low.high, high.low);
  if (!next || !nearAll(low.high, next)) return null;
  const top = alignAll(low.high, high.high);
  if (!top) return null;
  const t = (low.z1 - low.z0) / (high.z1 - low.z0);
  if (!nearAll(low.high, blendAll(low.low, top, t))) return null;
  return { z0: low.z0, z1: high.z1, low: low.low, high: top };
}

const stairs = (z0: number, z1: number, at: At): LoftGroup => {
  const s = at((z0 + z1) / 2).map(rounded);
  return { z0, z1, low: s, high: s };
};

/** Kusy obrysů mezi `z0` a `z1` zdola nahoru; `at` dá obrysy v jedné výšce. */
export function loftGroups(z0: number, z1: number, at: At): LoftGroup[] {
  const known = new Map<number, readonly Shape[]>();
  const cached: At = (z) => {
    const have = known.get(z);
    if (have) return have;
    const made = at(z).map((s) =>
      s.map((p) => ({ outer: cleanRing(p.outer), holes: p.holes.map((q) => cleanRing(q)) })),
    );
    known.set(z, made);
    return made;
  };
  const split = (a: number, b: number): LoftGroup[] => {
    if (b - a < THIN) return [];
    const whole = straight(a, b, cached);
    if (whole) return [whole];
    if (known.size > BUDGET) return [stairs(a, b, cached)];
    return [...split(a, (a + b) / 2), ...split((a + b) / 2, b)];
  };
  const parts = split(z0, z1);
  if (!parts.length) return [stairs(z0, z1, cached)];
  const out: LoftGroup[] = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    const one = last && joinedGroup(last, p);
    if (one) out[out.length - 1] = one;
    else out.push(p);
  }
  // Tenký kus se zlomem se vynechal: sousedé se potkají v jeho výšce.
  return out.map((p, i) => ({
    ...p,
    z0: i ? ((out[i - 1] as LoftGroup).z1 + p.z0) / 2 : z0,
    z1: i < out.length - 1 ? (p.z1 + (out[i + 1] as LoftGroup).z0) / 2 : z1,
  }));
}

/** Těleso z obrysů jednoho kusu; svislé boky = hranol bez horního obrysu. */
export const loftOf = (z0: number, z1: number, low: Shape, high: Shape): Loft => ({
  ...{ z0, z1, shape: low },
  ...(!near(low, high, 0.005) && { top: high }),
});

/** Tělesa jednoho obrysu mezi `z0` a `z1` zdola nahoru; prázdná se vynechají. */
export const lofts = (z0: number, z1: number, at: (z: number) => Shape): Loft[] =>
  loftGroups(z0, z1, (z) => [at(z)]).flatMap(({ z0: a, z1: b, low: [low = []], high: [high = []] }) =>
    low.length ? [loftOf(a, b, low, high)] : [],
  );

/** Těleso upravené výpočtem v rovině (rozdíl, průnik); hranol zůstane hranolem. */
export const reshapedLoft = (l: Loft, f: (s: Shape) => Shape): Loft[] => {
  if (l.top) return lofts(l.z0, l.z1, (z) => f(loftAt(l, z)));
  const shape = f(l.shape);
  return shape.length ? [{ z0: l.z0, z1: l.z1, shape }] : [];
};

/** Dvě tělesa nad sebou jako jedno, když bok pokračuje; null = láme se. */
export function joinedLoft(low: Loft, high: Loft): Loft | null {
  const g = joinedGroup(
    { z0: low.z0, z1: low.z1, low: [low.shape], high: [loftTop(low)] },
    { z0: high.z0, z1: high.z1, low: [high.shape], high: [loftTop(high)] },
  );
  return g && loftOf(g.z0, g.z1, g.low[0] ?? [], g.high[0] ?? []);
}
