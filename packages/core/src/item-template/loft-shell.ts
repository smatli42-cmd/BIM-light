// Skořepina přechodu (STAV-tvary-3d K): dutina = vnější povrch odsazený dovnitř o tloušťku, zmenšený o prohlubeň
// zvětšenou o tutéž tloušťku. Z tělesa ji odečte subtract-parts.ts. Odsazení v prostoru: v každé výšce rozhodne
// koule poloměru stěny vedená po sousedních výškách, takže i šikmá stěna má plnou tloušťku.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { insetRing, samePoint, type TriMesh } from '../mesh/index.ts';
import { levelsOf, ringAt } from './loft-fillet.ts';
import { loftMesh, type LoftRing } from './loft-mesh.ts';
import { mm } from './loft-sections.ts';
import type { LoftShell } from './loft-types.ts';
import type { Uvw } from './loft-wall.ts';
import { num, type ShapeCtx } from './shape-context.ts';

/** Dutina v soustavě kusu: `inset` minus `keep` (stěna kolem prohlubně). */
export interface Cavity {
  readonly inset: TriMesh;
  readonly keep?: TriMesh;
  /** Cesta v hlášce. */
  readonly path: string;
}

/** Vzorků koule na výšku a přesah otevřenou stranou (mm). */
const BALL = 6;
const BEYOND = 1;
/** Odchylka stěny dutiny, kterou není třeba dělit (podíl tloušťky) – je uvnitř, stačí hrubší dělení. */
const FLAT = 0.05;
/** Bod zad: normála míří dozadu (kosinus). */
const BACK = 0.7;

const at = <T>(a: readonly T[], i: number): T => a[((i % a.length) + a.length) % a.length] as T;

/** Vnější normála obrysu (proti směru hodin) v bodě i; v ostrém rohu přeskočí body na sobě. */
function normal(ring: readonly Vec2[], i: number): Vec2 {
  const p = at(ring, i);
  const far = (q: Vec2) => Math.hypot(q.x - p.x, q.y - p.y) > 1e-6;
  let [a, b] = [i - 1, i + 1];
  while (a > i - ring.length && !far(at(ring, a))) a--;
  while (b < i + ring.length && !far(at(ring, b))) b++;
  const [u, v] = [at(ring, a), at(ring, b)];
  const dir = (s: Vec2, e: Vec2) => {
    const l = Math.hypot(e.x - s.x, e.y - s.y) || 1;
    return { x: (e.y - s.y) / l, y: (s.x - e.x) / l };
  };
  const [n, m] = [dir(u, p), dir(p, v)];
  const l = Math.hypot(n.x + m.x, n.y + m.y) || 1;
  return { x: (n.x + m.x) / l, y: (n.y + m.y) / l };
}

/**
 * Obrys bez zpětných úseků: hladký přechod v ostrém rohu přejede roh o zlomek mm a vrátí se (rovná záda
 * „D“), takový obrys odsadit nejde. Body za rohem se vrátí do rohu
 * vždy i se shodnými sousedy – různých míst tak pokaždé ubude a smyčka skončí.
 */
export function withoutSpikes(points: readonly Vec2[]): Vec2[] {
  const ring = [...points];
  // Po vrácení bodu se zkouší znovu od začátku úseku: zpětný úsek mívá víc bodů.
  for (let i = 0; i < ring.length; i++) {
    const p = at(ring, i);
    let [a, b] = [i - 1, i + 1];
    while (a > i - ring.length && samePoint(at(ring, a), p)) a--;
    while (b < i + ring.length && samePoint(at(ring, b), p)) b++;
    const [u, v] = [at(ring, a), at(ring, b)];
    const [ux, uy, vx, vy] = [p.x - u.x, p.y - u.y, v.x - p.x, v.y - p.y];
    if (ux * vx + uy * vy < -0.999 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) {
      for (let k = a + 1; k < b; k++) ring[(k + ring.length) % ring.length] = { ...v };
      i = Math.max(a, 0) - 1;
    }
  }
  return ring;
}
const cleanAt = (rings: readonly LoftRing[], w: number) => withoutSpikes(ringAt(rings, w));

/** Obrys povrchu odsazeného o t dovnitř (`side` 1) nebo ven (−1) ve výšce w; null = nevejde se. */
function offsetAt(rings: readonly LoftRing[], w: number, t: number, side: 1 | -1): Vec2[] | null {
  const [z0, z1] = [heightAt(rings, 0), heightAt(rings, rings.length - 1)];
  const [lo, hi] = [Math.min(z0, z1), Math.max(z0, z1)];
  const base = cleanAt(rings, w);
  let best: { p: Vec2; d: number }[] | null = null;
  for (let j = 0; j <= BALL; j++) {
    const angle = (Math.PI * j) / BALL;
    const z = w + t * Math.cos(angle);
    // Nad okrajem a pod dnem povrch není; dovnitř se bere, jako by stěna pokračovala rovně.
    if (side < 0 && (z < lo - 1e-6 || z > hi + 1e-6)) continue;
    const ring = insetRing(cleanAt(rings, z), side * t * Math.sin(angle));
    if (!ring) return null;
    const depth = ring.map((p, i) => {
      const [n, b] = [normal(base, i), at(base, i)];
      return { p, d: -side * ((p.x - b.x) * n.x + (p.y - b.y) * n.y) };
    });
    best = best ? best.map((x, i) => (at(depth, i).d > x.d ? at(depth, i) : x)) : depth;
  }
  return best && best.map((x) => x.p);
}

const heightAt = (rings: readonly LoftRing[], k: number) => rings[k]?.pts[0]?.z ?? 0;
const lift = (ring: readonly Vec2[], z: number): LoftRing => ({ pts: ring.map((p): Uvw => ({ ...p, z })) });

/** Výšky prstenců odsazeného povrchu od a do b: zlomy stěny, místa o tloušťku vedle nich a pravidelné dělení. */
function heights(rings: readonly LoftRing[], t: number, a: number, b: number): number[] {
  const [lo, hi] = [Math.min(a, b), Math.max(a, b)];
  const steps = Array.from({ length: 13 }, (_, i) => lo + ((hi - lo) * i) / 12);
  const breaks = levelsOf(rings).flatMap((w) => [-t, -t / 2, 0, t / 2, t].map((d) => w + d));
  const all = [...steps, ...breaks].filter((w) => w > lo && w < hi).sort((x, y) => x - y);
  // Oblouk R 50 dělený po 1/80 výšky má odchylku pod 0,2 mm.
  const step = Math.max(t / 3, (hi - lo) / 80);
  const out = [lo];
  for (const w of all) if (w - (out.at(-1) as number) > step && hi - w > step) out.push(w);
  out.push(hi);
  return a <= b ? out : out.reverse();
}

/** Prstence bez těch, které leží na přímé stěně mezi sousedy (Douglas–Peucker po výšce). */
function thinned(rings: readonly LoftRing[], t: number): LoftRing[] {
  const keep = new Set([0, rings.length - 1]);
  const split = (lo: number, hi: number) => {
    const [a, b] = [at(rings, lo), at(rings, hi)];
    const [za, zb] = [heightAt(rings, lo), heightAt(rings, hi)];
    let [far, most] = [-1, FLAT * t];
    for (let k = lo + 1; k < hi; k++) {
      const u = (heightAt(rings, k) - za) / (zb - za);
      at(rings, k).pts.forEach((p, i) => {
        const [q, s] = [at(a.pts, i), at(b.pts, i)];
        const off = Math.hypot(p.x - q.x - (s.x - q.x) * u, p.y - q.y - (s.y - q.y) * u);
        if (off > most) [far, most] = [k, off];
      });
    }
    if (far < 0) return;
    keep.add(far);
    split(lo, far);
    split(far, hi);
  };
  split(0, rings.length - 1);
  return rings.filter((_, k) => keep.has(k));
}

const rearOf = (ring: readonly Vec2[]) => Math.min(...ring.map((p) => p.y));

/**
 * Leží bod prstence v zádech? Roh rovných zad má normálu na půl cesty ke straně – rozhodne poloha: `flat` je líc
 * rovných zad dutiny (jediný bod odsazení může v rohu o kousek přejet, měřit od něj nejde).
 */
const backFlags = (ring: readonly Vec2[], flat: number): boolean[] =>
  ring.map((p, i) => p.y < Math.max(flat, rearOf(ring)) + 0.1 || -normal(ring, i).y > BACK);

/**
 * Záda dutiny vysunutá před rovinu zad předmětu. Vysunou se ve všech výškách tytéž sloupce bodů (jinak by se otvor
 * mezi výškami zkosil); ostatní body zad se stáhnou do rohu, aby otvor sahal od boku k boku.
 */
function openBacks(rings: readonly (readonly Vec2[])[], flats: readonly number[], back: number): Vec2[][] {
  const flags = rings.map((r, k) => backFlags(r, at(flats, k)));
  const n = rings[0]?.length ?? 0;
  const common = Array.from({ length: n }, (_, i) => flags.every((f) => at(f, i)));
  return rings.map((ring, k) => {
    const out = ring.map((p, i) => (at(common, i) ? { x: p.x, y: back } : p));
    for (const step of [1, -1])
      for (let e = 0; e < n; e++) {
        if (!at(common, e) || at(common, e + step)) continue;
        let last = e;
        while (last - e < n && e - last < n && at(at(flags, k), last + step)) last += step;
        const corner = at(ring, last);
        out[e] = { x: corner.x, y: back };
        for (let i = e + step; i !== last + step; i += step) out[(i + n) % n] = corner;
      }
    return out;
  });
}

/** Prstence dutiny od spodku k okraji; null = nevejde se (nahlášeno). */
function insetRings(
  outer: readonly LoftRing[],
  t: number,
  open: LoftShell['open'],
  path: string,
  c: ShapeCtx,
) {
  const [z0, z1] = [heightAt(outer, 0), heightAt(outer, outer.length - 1)];
  const dir = Math.sign(z1 - z0);
  const [from, to] = [open === 'base' ? z0 : z0 + dir * t, z1 - dir * t];
  const fail = (message: string) => {
    c.issues.push({ path, message });
    return null;
  };
  if ((to - from) * dir < t) return fail(`skořepina ${mm(t)} mm je na výšku tělesa moc tlustá`);
  const all = heights(outer, t, from, to).map((w) => ({ w, ring: offsetAt(outer, w, t, 1) }));
  if (open === 'base' && !all[0]?.ring) return fail(`otevřená strana je na stěnu ${mm(t)} mm úzká`);
  // Zúžený konec, kam se odsazení nevejde, zůstane plný.
  const start = all.findIndex((x) => x.ring);
  const tail = all.slice(start).findIndex((x) => !x.ring);
  const gap = tail < 0 ? undefined : all[start + tail];
  if (gap && all.slice(start + tail).some((x) => x.ring))
    return fail(
      `obrys u výšky ${mm(gap.w)} nejde o ${mm(t)} mm odsadit – zmenši tloušťku nebo zjednoduš obrys`,
    );
  const kept = start < 0 ? [] : all.slice(start, tail < 0 ? undefined : start + tail);
  if (kept.length < 2) return fail(`skořepina ${mm(t)} mm se do tělesa nevejde`);
  const back = Math.min(...outer.map((r) => rearOf(r.pts))) - BEYOND;
  const flats = kept.map(({ w }) => rearOf(cleanAt(outer, w)) + t);
  const inner = kept.map((x) => x.ring as Vec2[]);
  const rings = (open === 'back' ? openBacks(inner, flats, back) : inner).map((r, k) =>
    lift(r, at(kept, k).w),
  );
  const first = kept[0]?.ring as Vec2[];
  const walls = thinned(rings, t);
  return open === 'base' ? [lift(first, z0 - dir * BEYOND), ...walls] : walls;
}

/** Prohlubeň zvětšená o tloušťku stěny, od okraje pod dno. */
function keepRings(inner: readonly LoftRing[], t: number): LoftRing[] | null {
  const [rim, floor] = [heightAt(inner, 0), heightAt(inner, inner.length - 1)];
  const dir = Math.sign(floor - rim);
  const rings = heights(inner, t, rim, floor + dir * t).map((w) => {
    const ring = offsetAt(inner, w, t, -1);
    return ring && lift(ring, w);
  });
  return rings.every(Boolean) ? thinned(rings as LoftRing[], t) : null;
}

export function shellCavity(
  o: {
    readonly outer: readonly LoftRing[];
    readonly inner: readonly LoftRing[] | null;
    readonly shell: LoftShell;
  },
  place: (p: Uvw) => Vec3,
  c: ShapeCtx,
): Cavity | null {
  const path = `${c.path}.shape.shell`;
  const t = num(o.shell.wall, `${path}.wall`, c);
  if (t === null) return null;
  if (!(t > 0)) {
    c.issues.push({ path: `${path}.wall`, message: `tloušťka stěny ${mm(t)} – musí být kladná` });
    return null;
  }
  const inset = insetRings(o.outer, t, o.shell.open, path, c);
  if (!inset) return null;
  const keep = o.inner && keepRings(o.inner, t);
  if (o.inner && !keep) {
    c.issues.push({
      path,
      message: `stěnu ${mm(t)} mm kolem prohlubně nejde vytvořit – zjednoduš její obrys`,
    });
    return null;
  }
  return { inset: loftMesh(inset, place), ...(keep && { keep: loftMesh(keep, place) }), path };
}
