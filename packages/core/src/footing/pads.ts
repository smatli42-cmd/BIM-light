// Patky (návrh základů 3.8): střed, natočení a rozměry částí. Patka pod sloupkem se počítá z osy a průřezu
// sloupku, takže s ním jde i s jeho natočením; samostatná má vlastní bod. Nic se neukládá (základ 4).
import { beamSolid } from '../beam/geometry.ts';
import type { Beam } from '../beam/types.ts';
import { add, mul, type Path, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { orientedRect } from '../stair/supports.ts';
import type { FootingValues } from './resolve.ts';
import type { Footing, FootingPart, FootingType, FootingWidth } from './types.ts';

const RAD = Math.PI / 180;

/** Rozměry části patky (mm); `top*` jen u stupňovité a zkosené. */
export interface PadSize {
  readonly width: number;
  readonly length: number;
  readonly topWidth: number;
  readonly topLength: number;
}

export interface PadGeometry {
  /** Střed patky a natočení šířky od osy x (°). */
  readonly at: Vec2;
  readonly angle: number;
  /** Rozměry částí podle jejich id. */
  readonly sizes: Readonly<Record<Id, PadSize>>;
}

export const isPad = (t: FootingType): boolean => t.shape === 'pad';

/** Sloupek: svislý trám s rolí sloupku (návrh základů 3.1). */
export const isPost = (b: Beam): boolean => b.role === 'post';

export interface PostFoot {
  /** Střed průřezu v patě (osa může ležet na boku průřezu). */
  readonly at: Vec2;
  /** Výška paty nad ±0,000 (mm). */
  readonly z: number;
  /** Natočení šířky průřezu od osy x (°). */
  readonly angle: number;
  /** Obrys průřezu b × h v půdorysu. */
  readonly outline: readonly Vec2[];
}

/** Pata sloupku. */
export function postFoot(m: Model, b: Beam): PostFoot {
  const { startCut: _s, endCut: _e, ...plain } = b;
  const { startRing, endRing, frame } = beamSolid(m, plain);
  const up = b.start.z <= b.end.z;
  const ring = up ? startRing : endRing;
  const sum = ring.reduce((t, p) => ({ x: t.x + p.x, y: t.y + p.y }), { x: 0, y: 0 });
  // Sloupek kreslený shora dolů má levý bok na opačné straně.
  const deg = Math.atan2(frame.left.y, frame.left.x) / RAD - (up ? 0 : 180);
  const angle = Math.round(((deg + 540) % 360) * 1e6) / 1e6 - 180;
  return {
    at: { x: sum.x / ring.length, y: sum.y / ring.length },
    z: (m.storeys[b.storeyId]?.elevation ?? 0) + Math.min(b.start.z, b.end.z),
    angle: angle === -180 ? 180 : angle + 0,
    outline: ring.map((p) => ({ x: p.x, y: p.y })),
  };
}

/** Směr šířky patky natočené o `angle` stupňů. */
export const padDir = (angle: number): Vec2 => ({ x: Math.cos(angle * RAD), y: Math.sin(angle * RAD) });

/** Obdélník se středem `at`: šířka ve směru natočení, délka napříč (proti směru hodin). */
export const padRect = (at: Vec2, angle: number, width: number, length: number): Vec2[] =>
  orientedRect(at, padDir(angle), width, length);

/** Hlavní část patky: nejvyšší. Nese vlastní rozměr kusu a přebytek výšky (pod ní bývá podkladní beton). */
export const padMain = (t: FootingType): FootingPart | undefined =>
  t.parts.reduce<FootingPart | undefined>(
    (best, p) => (best && Number(best.height) >= Number(p.height) ? best : p),
    undefined,
  );

/** Pevná šířka části; patka šířku podle stěny nemá. */
const fixedOf = (w: FootingWidth | undefined, or: number): number => (w && 'fixed' in w ? w.fixed : or);

/** Rozměry části podle typu. */
export function partSize(p: FootingPart): PadSize {
  const width = fixedOf(p.width, 0);
  const length = p.length ?? width;
  const narrow = p.profile !== 'rect';
  const topWidth = narrow ? fixedOf(p.topWidth, width) : width;
  const topLength = narrow ? (p.topLength ?? (p.topWidth ? topWidth : length)) : length;
  return { width, length, topWidth, topLength };
}

/**
 * Rozměry částí kusu: vlastní šířka a délka patří hlavní části, podkladní vrstvy pod ní si drží přesah (stejně jako
 * při změně typu, resized.ts); stupeň nikdy nepřečnívá.
 */
export function padSizes(t: FootingType, v: Pick<FootingValues, 'width' | 'length'>): Record<Id, PadSize> {
  const main = padMain(t);
  const own = main && partSize(main);
  const by = (now: number | null, was = 0) => (now === null ? 0 : now - was);
  const [dw, dl] = [by(v.width, own?.width), by(v.length, own?.length)];
  const from = main ? t.parts.indexOf(main) : 0;
  return Object.fromEntries(
    t.parts.map((p, i) => {
      const s = partSize(p);
      if (i < from) return [p.id, s];
      const [width, length] = [Math.max(1, s.width + dw), Math.max(1, s.length + dl)];
      return [
        p.id,
        { width, length, topWidth: Math.min(s.topWidth, width), topLength: Math.min(s.topLength, length) },
      ];
    }),
  );
}

/** Střed, natočení a rozměry patky; null = patka nemá pod čím stát. */
export function padGeometry(
  m: Model,
  f: Footing,
  t: FootingType,
  v: FootingValues,
  post: Beam | null,
): PadGeometry | null {
  const sizes = padSizes(t, v);
  if (f.place.on === 'point') return { at: f.place.at, angle: f.place.angle, sizes };
  if (!post) return null;
  const foot = postFoot(m, post);
  const d = padDir(foot.angle);
  const at = add(foot.at, add(mul(d, v.offset), mul({ x: -d.y, y: d.x }, v.offsetY)));
  return { at, angle: foot.angle + v.angle, sizes };
}

/** Největší půdorysný rozměr patky (mm) – kóty, výběr a úchopy. */
export function padExtent(g: PadGeometry): { width: number; length: number } {
  const all = Object.values(g.sizes);
  return {
    width: Math.max(0, ...all.map((s) => s.width)),
    length: Math.max(0, ...all.map((s) => s.length)),
  };
}

/** Obrys části patky; `up` = 0 dole, 1 horní stupeň nebo plocha, mezi nimi zkosení. */
export function padRing(g: PadGeometry, part: FootingPart, up: number): Vec2[] {
  const s = g.sizes[part.id];
  if (!s) return [];
  const [w, l] = [s.width + (s.topWidth - s.width) * up, s.length + (s.topLength - s.length) * up];
  return padRect(g.at, g.angle, w, l);
}

/** Středová čára patky ve směru délky (kóty k bokům a ose ji berou jako osu pasu). */
export function padAxis(g: PadGeometry): Path {
  const d = padDir(g.angle);
  const half = padExtent(g).length / 2;
  const n = { x: -d.y * half, y: d.x * half };
  return {
    kind: 'line',
    start: { x: g.at.x - n.x, y: g.at.y - n.y },
    end: { x: g.at.x + n.x, y: g.at.y + n.y },
  };
}
