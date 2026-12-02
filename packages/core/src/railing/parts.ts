// Díly zábradlí z trasy a typu (katalog-schodiste 32): madlo nahoře ve výšce H nad spodkem (s přesahem na
// koncích šikmé trasy, zakončení rovně / dolů), sloupky na začátku, konci, v každém lomu a mezi nimi
// rovnoměrně s roztečí nejvýš `posts.spacing` (rozhodnutí 7), výplň v polích mezi sloupky (mřížka polí,
// základ 18): svislé pruty se světlou mezerou nejvýš `infill.spacing`, lanka rovnoběžně se spodkem
// (na rameni ve sklonu), sklo / plech jako desky. Nic se neukládá (základ 4).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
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
}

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

/** Staničení sloupků: začátek, lomy, konec a mezi nimi rovnoměrně s roztečí ≤ spacing. */
export function postStations(st: PathStations, spacing: number): number[] {
  const keys = [0, ...st.corners(), st.length];
  const out: number[] = [0];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1] as number;
    const b = keys[i] as number;
    const n = Math.max(1, Math.ceil((b - a) / Math.max(100, spacing) - 1e-6));
    for (let k = 1; k <= n; k++) out.push(a + ((b - a) * k) / n);
  }
  return out;
}

/** Osa madla: spodek + H, na koncích šikmé trasy vodorovný přesah a případně ohyb dolů. */
function railAxis(st: PathStations, H: number, type: RailingType, slopedEnds: [boolean, boolean]): Vec3[] {
  const pts = st.path.map((p) => up(p, H - type.topRail.depth / 2));
  const ext = type.extension;
  const extend = (end: 'start' | 'end') => {
    const at = end === 'start' ? st.at(0) : st.at(st.length);
    const sign = end === 'start' ? -1 : 1;
    const base = end === 'start' ? (pts[0] as Vec3) : (pts[pts.length - 1] as Vec3);
    const q = { x: base.x + at.t.x * ext * sign, y: base.y + at.t.y * ext * sign, z: base.z };
    const tail = type.end === 'down' ? [q, up(q, -100)] : [q];
    return end === 'start' ? tail.reverse() : tail;
  };
  const head = ext > 0 && slopedEnds[0] ? extend('start') : [];
  const tail = ext > 0 && slopedEnds[1] ? extend('end') : [];
  return [...head, ...pts, ...tail];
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
      bars.push(bar('bar', up(p, f.bottomGap), up(p, top), [f.size, f.size], false, t, f.materialId));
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

/** Díly zábradlí ze spodku trasy, výšky H a typu. `slopedEnds` = šikmý začátek / konec (přesah madla). */
export function railingParts(
  path: readonly Vec3[],
  H: number,
  type: RailingType,
  slopedEnds: [boolean, boolean],
): RailingParts {
  const st = new PathStations(path);
  const posts = postStations(st, type.posts.spacing);
  const rail = railAxis(st, H, type, slopedEnds);
  const tr = type.topRail;
  const bars: RailBar[] = [];
  const panels: RailPanel[] = [];
  for (let i = 1; i < rail.length; i++) {
    const a = rail[i - 1] as Vec3;
    const b = rail[i] as Vec3;
    const t = { x: b.x - a.x, y: b.y - a.y };
    bars.push(bar('rail', a, b, [tr.width, tr.depth], tr.profile === 'round', t, tr.materialId));
  }
  const pw = type.posts.width;
  if (pw > 0)
    for (const s of posts) {
      const { p, t } = st.at(s, true);
      const top = H - tr.depth;
      bars.push(bar('post', p, up(p, top), [pw, type.posts.depth], false, t, type.posts.materialId));
    }
  for (let i = 1; i < posts.length; i++) {
    const half = pw > 0 ? pw / 2 : 0;
    const r = infill(st, (posts[i - 1] as number) + half, (posts[i] as number) - half, H, type);
    bars.push(...r.bars);
    panels.push(...r.panels);
  }
  return { bars, panels, posts, rail };
}
