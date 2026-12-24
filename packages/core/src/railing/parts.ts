// Díly zábradlí z trasy a typu (katalog-schodiste 32): madlo nahoře ve výšce H nad spodkem (s přesahem na
// koncích šikmé trasy, zakončení rovně / dolů), sloupky na začátku, konci, v každém lomu a mezi nimi
// rovnoměrně s roztečí nejvýš `posts.spacing` (rozhodnutí 7), výplň v polích mezi sloupky (mřížka polí,
// základ 18): svislé pruty se světlou mezerou nejvýš `infill.spacing`, lanka rovnoběžně se spodkem
// (na rameni ve sklonu), sklo / plech jako desky. Nic se neukládá (základ 4).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { isRoundPost, isRoundRail } from './profiles.ts';
import { PathStations } from './station.ts';
import type { RailingType } from './types.ts';

export type BarKind = 'rail' | 'post' | 'bar' | 'cable';

/** Prut: osa a → b, průřez w (vodorovně kolmo k ose) × d; t = směr trasy (natočení svislých prutů). */
export interface RailBar {
  readonly kind: BarKind;
  readonly a: Vec3;
  readonly b: Vec3;
  readonly w: number;
  readonly d: number;
  readonly round: boolean;
  readonly t: Vec2;
  readonly materialId: string | null;
  /**
   * Sklon madla nad svislým prutem (dz na mm ve směru t): vršek sloupku a prutu je seříznutý podle madla
   * (připomínka uživatele 2026-12-02 – „sloupek musí nahoře navazovat na madlo“).
   */
  readonly slope?: number;
}

/** Sklon spodku trasy ve staničení s (dz / ds v půdorysu). */
const slopeAt = (st: PathStations, s: number): number => {
  const d = Math.min(1, s, st.length - s);
  return d > 0.01 ? (st.at(s + d).p.z - st.at(s - d).p.z) / (2 * d) : 0;
};

/** Deska výplně (sklo, plech): čtyřúhelník ve svislé rovině trasy a tloušťka. */
export interface RailPanel {
  readonly kind: 'glass' | 'panel';
  readonly quad: readonly [Vec3, Vec3, Vec3, Vec3];
  readonly t: number;
  readonly materialId: string | null;
}

export interface RailingParts {
  readonly bars: readonly RailBar[];
  readonly panels: readonly RailPanel[];
  /** Staničení sloupků (i bez sloupků = hranice polí). */
  readonly posts: readonly number[];
  /** Osa madla (3D) i s přesahy. */
  readonly rail: readonly Vec3[];
}

const up = (p: Vec3, dz: number): Vec3 => ({ x: p.x, y: p.y, z: p.z + dz });

/** Kde stojí sloupky na schodišti (stair-posts.ts) a co je pod ostatními. */
export interface PostPlan {
  /** Sloupky na stupních: staničení a nášlap pod sloupkem. */
  readonly fixed: readonly { readonly s: number; readonly z: number }[];
  /** Úseky staničení ramen, kde stojí jen sloupky na stupních. */
  readonly sloped: readonly (readonly [number, number])[];
  /** Nášlap / podesta pod bodem; null = spodek trasy. */
  readonly surface: (p: Vec2) => number | null;
}

export const NO_STAIR_POSTS: PostPlan = { fixed: [], sloped: [], surface: () => null };

interface PostAt {
  readonly s: number;
  readonly z: number | null;
}

/**
 * Sloupky: na stupních podle plánu, jinde začátek, lomy a konec trasy (mimo ramena) a mezi nimi rovnoměrně
 * s roztečí nejvýš `spacing` (rozhodnutí 7).
 */
export function postStations(st: PathStations, spacing: number, plan: PostPlan = NO_STAIR_POSTS): PostAt[] {
  const onRun = (s: number) => plan.sloped.some(([a, b]) => s > a - 1 && s < b + 1);
  const keys = [0, ...st.corners(), st.length].filter((s) => !onRun(s)).map((s) => ({ s, z: null }));
  const all = [...plan.fixed, ...keys].sort((a, b) => a.s - b.s);
  const out: PostAt[] = [];
  for (const k of all) {
    const prev = out[out.length - 1];
    if (prev && k.s - prev.s < 1) continue;
    if (prev) {
      const n = Math.max(1, Math.ceil((k.s - prev.s) / Math.max(100, spacing) - 1e-6));
      for (let i = 1; i < n; i++) out.push({ s: prev.s + ((k.s - prev.s) * i) / n, z: null });
    }
    out.push(k);
  }
  return out;
}

/** Osa madla: spodek + H, na koncích vodorovný přesah (začátek, konec) a případně ohyb dolů. */
function railAxis(st: PathStations, H: number, type: RailingType, ext: readonly [number, number]): Vec3[] {
  const pts = st.path.map((p) => up(p, H - type.topRail.depth / 2));
  const extend = (end: 'start' | 'end') => {
    const len = end === 'start' ? ext[0] : ext[1];
    const at = end === 'start' ? st.at(0) : st.at(st.length);
    const sign = end === 'start' ? -1 : 1;
    const base = end === 'start' ? (pts[0] as Vec3) : (pts[pts.length - 1] as Vec3);
    const q = { x: base.x + at.t.x * len * sign, y: base.y + at.t.y * len * sign, z: base.z };
    const tail = type.end === 'down' ? [q, up(q, -100)] : [q];
    return end === 'start' ? tail.reverse() : tail;
  };
  const head = ext[0] > 0 ? extend('start') : [];
  const tail = ext[1] > 0 ? extend('end') : [];
  return [...head, ...pts, ...tail];
}

/** Vodorovný směr úseku i − 1 → i, nebo null (svislý úsek; šum souřadnic není směr). */
function flatDir(rail: readonly Vec3[], i: number): Vec2 | null {
  const [a, b] = [rail[i - 1], rail[i]];
  if (!a || !b) return null;
  const t = { x: b.x - a.x, y: b.y - a.y };
  return Math.hypot(t.x, t.y) > 1e-3 ? t : null;
}

/**
 * Směr madla pro průřez. Svislý úsek (skok výšky na podestě) vlastní směr nemá: šířka madla v něm jde napříč
 * trasou jako v sousedním úseku (RD-112).
 */
function railWidthDir(rail: readonly Vec3[], i: number): Vec2 {
  const own = flatDir(rail, i);
  if (own) return own;
  const near = flatDir(rail, i - 1) ?? flatDir(rail, i + 1);
  return near ? { x: -near.y, y: near.x } : { x: 0, y: 0 };
}

function bar(
  kind: BarKind,
  a: Vec3,
  b: Vec3,
  size: [number, number],
  round: boolean,
  t: Vec2,
  materialId: string | null,
): RailBar {
  return { kind, a, b, w: size[0], d: size[1], round, t, materialId };
}

/** Výplň jednoho pole mezi staničeními s0 a s1 (líce sloupků). */
function infill(st: PathStations, s0: number, s1: number, H: number, type: RailingType) {
  const f = type.infill;
  const bars: RailBar[] = [];
  const panels: RailPanel[] = [];
  const top = H - type.topRail.depth;
  if (s1 - s0 < 1 || f.kind === 'none' || top <= f.bottomGap) return { bars, panels };
  if (f.kind === 'bars') {
    const L = s1 - s0;
    const n = Math.max(0, Math.ceil((L - f.spacing) / (f.spacing + f.size) - 1e-6));
    const gap = (L - n * f.size) / (n + 1);
    for (let i = 0; i < n; i++) {
      const { p, t } = st.at(s0 + gap * (i + 1) + f.size * (i + 0.5), true);
      const s = s0 + gap * (i + 1) + f.size * (i + 0.5);
      const b = bar('bar', up(p, f.bottomGap), up(p, top), [f.size, f.size], false, t, f.materialId);
      bars.push({ ...b, slope: slopeAt(st, s) });
    }
  } else if (f.kind === 'cables') {
    const n = Math.max(1, Math.ceil((top - f.bottomGap) / Math.max(10, f.spacing) - 1e-6));
    const step = (top - f.bottomGap) / n;
    const pts = st.between(s0, s1);
    for (let j = 0; j < n; j++)
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1] as Vec3;
        const b = pts[i] as Vec3;
        const t = { x: b.x - a.x, y: b.y - a.y };
        const off = f.bottomGap + j * step;
        bars.push(bar('cable', up(a, off), up(b, off), [f.size, f.size], true, t, f.materialId));
      }
  } else {
    const pts = st.between(s0 + 5, s1 - 5);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1] as Vec3;
      const b = pts[i] as Vec3;
      if (Math.hypot(b.x - a.x, b.y - a.y) < 1) continue;
      const quad = [up(a, f.bottomGap), up(b, f.bottomGap), up(b, top - 30), up(a, top - 30)] as const;
      panels.push({ kind: f.kind, quad, t: f.size, materialId: f.materialId });
    }
  }
  return { bars, panels };
}

/** Díly zábradlí ze spodku trasy, výšky H a typu. `ext` = přesah madla na začátku a konci (mm). */
export function railingParts(
  path: readonly Vec3[],
  H: number,
  type: RailingType,
  ext: readonly [number, number],
  plan: PostPlan = NO_STAIR_POSTS,
): RailingParts {
  const st = new PathStations(path);
  const at = postStations(st, type.posts.spacing, plan);
  const posts = at.map((x) => x.s);
  const rail = railAxis(st, H, type, ext);
  const tr = type.topRail;
  const bars: RailBar[] = [];
  const panels: RailPanel[] = [];
  for (let i = 1; i < rail.length; i++) {
    const a = rail[i - 1] as Vec3;
    const b = rail[i] as Vec3;
    const t = railWidthDir(rail, i);
    bars.push(bar('rail', a, b, [tr.width, tr.depth], isRoundRail(tr.profile), t, tr.materialId));
  }
  const pw = type.posts.width;
  if (pw > 0)
    for (const x of at) {
      const { p, t } = st.at(x.s, true);
      const topZ = st.at(x.s).p.z + H - tr.depth;
      const z = x.z ?? plan.surface(p) ?? p.z;
      const foot = { ...p, z: type.posts.mount === 'side' ? z - type.posts.anchor : z };
      const round = isRoundPost(type.posts.profile);
      const post = bar(
        'post',
        foot,
        { ...p, z: topZ },
        [pw, type.posts.depth],
        round,
        t,
        type.posts.materialId,
      );
      bars.push({ ...post, slope: slopeAt(st, x.s) });
    }
  for (let i = 1; i < posts.length; i++) {
    const half = pw > 0 ? pw / 2 : 0;
    const r = infill(st, (posts[i - 1] as number) + half, (posts[i] as number) - half, H, type);
    bars.push(...r.bars);
    panels.push(...r.panels);
  }
  return { bars, panels, posts, rail };
}
