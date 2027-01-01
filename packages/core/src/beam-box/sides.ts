// Strana kaslíku v jednom místě osy: u rovného podhledu čelo až k jeho líci, u šikminy klesající od kaslíku navazuje dno
// rovnou na ni, u stěny dno dojde k jejímu líci. Rovný podhled za krátkým kusem šikminy se ke kaslíku protáhne.
import { insideRing } from '../covering/clip-line.ts';
import type { Vec2 } from '../geometry/index.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model, Status } from '../model/types.ts';
import { onLining } from '../roof/cheek-strips.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { allWalls } from '../wall/queries.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { zAt } from '../wall-roof/underside.ts';
import { atBox, type BoxFrame } from './hull.ts';
import { surfaceAt, type BoxSurface } from './surfaces.ts';
import type { BeamBoxFace, BeamBoxUpTo } from './types.ts';

export interface BoxSide {
  /** Na co strana navazuje: rovný podhled, šikmina, líc stěny, nebo nic. */
  readonly join: 'flat' | 'slope' | 'wall' | 'open';
  readonly face: boolean;
  /** Vnější hrana dna (napříč osou). */
  readonly x: number;
  /** Viditelný líc podhledu, ke kterému čelo dojde (mm nad ±0,000). */
  readonly top: number;
  readonly surface: BoxSurface | null;
  /** Kam sahá rovný podhled sám; mezi tím a hranou kaslíku se protáhne. Null = dosahuje až ke kaslíku. */
  readonly from: number | null;
  /** Šikmina, pod kterou se rovný podhled protáhne (jen s `from`). */
  readonly under?: BoxSurface;
  /** Sklon navazující šikminy od kaslíku dolů (tangens); 0 = nenavazuje na šikminu. */
  readonly tilt: number;
  /** Sklon šikminy, která od čela stoupá (tangens); chybí = k čelu dojde rovný podhled nebo nic. */
  readonly rise?: number;
  /** Jde tu volit, jestli k čelu dojde rovný strop, nebo šikmina? */
  readonly choice?: true;
  /** Kde začíná rovný podhled, když k čelu dojde šikmina (napříč osou). */
  readonly fold?: number;
  /** Jen v tělesech: kam v místě rozšíření dojde podhled nad příčným čelem (napříč osou). */
  readonly edge?: number;
  /** Jen v tělesech: šikmina, na kterou širší část naváže dnem; příčné čelo sahá jen pod ni. */
  readonly beneath?: BoxSurface;
}

interface PlanWall {
  readonly ring: readonly Vec2[];
  readonly bottom: number;
  readonly top: number;
}

export interface SideContext {
  readonly frame: BoxFrame;
  readonly surfaces: readonly BoxSurface[];
  readonly walls: readonly PlanWall[];
  /** Výšky, ve kterých se podhled hledá. */
  readonly window: readonly [number, number];
  readonly zb: number;
  /** Výška čela, když podhled vedle kaslíku není. */
  readonly alone: number;
}

/** Vedle hrany (mm) a jak daleko se hledá rovný podhled nebo průsečík se šikminou. */
const BESIDE = 2;
const REACH = 1500;
/** Menší sklon je rovina. */
const LEVEL = 1e-3;

/** Stěny, u kterých podhled končí; boční zeď vikýře stojí až nad ním (roof/cheek-strips.ts). */
export const boxWalls = (m: Model, status: Status): PlanWall[] =>
  allWalls(m).flatMap((w) => {
    if (!canJoinStatus(w.status, status) || onLining(m, w)) return [];
    try {
      const { bottom, top } = resolveHeight(m, w.height);
      return [{ ring: wallFootprint(m, w), bottom, top: w.roofAttach ? Infinity : top }];
    } catch {
      return [];
    }
  });

export const inWall = (walls: readonly PlanWall[], p: Vec2, z: number): boolean =>
  walls.some((w) => w.bottom < z && w.top > z && insideRing(p, w.ring));

const open = (x: number, top: number, face: boolean): BoxSide => ({
  ...{ join: 'open', face, x, top, surface: null, from: null, tilt: 0 },
});

/** Líc stěny mezi osou kaslíku a hranou `x`. */
function wallFace(c: SideContext, s: number, x: number, out: 1 | -1): number {
  let [free, inside] = [x - out * REACH, x];
  for (let i = 0; i < 40; i++) {
    const mid = (free + inside) / 2;
    if (inWall(c.walls, atBox(c.frame, s, mid), c.zb + 1)) inside = mid;
    else free = mid;
  }
  return Math.round(((free + inside) / 2) * 1e4) / 1e4;
}

/** Nejbližší rovný podhled směrem ven a místo, kde začíná. */
function flatBeyond(
  c: SideContext,
  s: number,
  x: number,
  out: 1 | -1,
): { f: BoxSurface; from: number } | null {
  const at = (d: number) => {
    const p = atBox(c.frame, s, x + out * d);
    return inWall(c.walls, p, c.zb + 1) ? null : surfaceAt(c.surfaces, p, c.window);
  };
  for (let d = 25; d <= 2 * REACH; d += 25) {
    const f = at(d);
    if (!f) return null;
    if (f.kind !== 'flat') continue;
    let [lo, hi] = [d - 25, d];
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(mid)?.kind === 'flat') hi = mid;
      else lo = mid;
    }
    return { f, from: x + out * hi };
  }
  return null;
}

/** Šikmina klesající od kaslíku: kde ji dno ve výšce `zb` protne. */
function slopeMeets(c: SideContext, s: number, x: number, out: 1 | -1, f: BoxSurface): BoxSide | null {
  const { r } = c.frame;
  const fall = -out * (f.plane.a * r.x + f.plane.b * r.y);
  if (fall < LEVEL || !level(c, f)) return null;
  const at = x + (out * (zAt(f.plane, atBox(c.frame, s, x)) - c.zb)) / fall;
  if (Math.abs(at - x) > REACH) return null;
  const there = surfaceAt(c.surfaces, atBox(c.frame, s, at + out * BESIDE), [c.window[0] - 50, c.window[1]]);
  if (there?.id !== f.id || there.kind !== 'slope') return null;
  return { join: 'slope', face: false, x: at, top: c.zb, surface: f, from: null, tilt: fall };
}

/** První šikmina za rovným podhledem, na kterou dno navázat jde. */
function slopeBeyond(c: SideContext, s: number, x: number, out: 1 | -1): BoxSide | null {
  for (let d = 0; d <= REACH; d += 50) {
    const f = surfaceAt(c.surfaces, atBox(c.frame, s, x + out * (d + BESIDE)), c.window);
    const met = f?.kind === 'slope' && slopeMeets(c, s, x, out, f);
    if (met) return met;
  }
  return null;
}

/** Jde šikmina podél kaslíku vodorovně? Jinak by čelo mělo po délce různou výšku. */
const level = ({ frame: { t } }: SideContext, f: BoxSurface): boolean =>
  Math.abs(f.plane.a * t.x + f.plane.b * t.y) <= 0.01;

/** Čelo až k šikmině, která od kaslíku stoupá. */
function slopeFace(c: SideContext, s: number, x: number, out: 1 | -1, f: BoxSurface): BoxSide {
  const { r } = c.frame;
  const rise = out * (f.plane.a * r.x + f.plane.b * r.y);
  const top = zAt(f.plane, atBox(c.frame, s, x));
  return { join: 'slope', face: true, x, top, surface: f, from: null, tilt: 0, rise };
}

/** Vystoupí kaslík ze šikminy jako schod? Šikmina od něj stoupá, podél něj je vodorovná a u hrany je výš než dno. */
function steps(c: SideContext, s: number, x: number, out: 1 | -1, f: BoxSurface): boolean {
  const { top, rise = 0 } = slopeFace(c, s, x, out, f);
  return level(c, f) && rise > LEVEL && top > c.zb + 0.5;
}

/** Jak má strana vypadat: čelo a co k němu dojde v šikmině. */
export interface SideWish {
  readonly face: BeamBoxFace;
  readonly upTo: BeamBoxUpTo;
}

/** Strana v místě `s`; null = není tu podhled ani stěna. */
export function sideAt(c: SideContext, s: number, x: number, out: 1 | -1, wish: SideWish): BoxSide | null {
  const mode = wish.face;
  const beside = atBox(c.frame, s, x + out * BESIDE);
  // Nad stěnou připojenou ke střeše je střecha, dno ale dojde k jejímu líci.
  if (inWall(c.walls, beside, c.zb + 1))
    return { ...open(wallFace(c, s, x, out), c.alone, false), join: 'wall' };
  const f = surfaceAt(c.surfaces, beside, c.window);
  if (!f) return null;
  const slope = mode === 'yes' ? null : f.kind === 'slope' ? slopeMeets(c, s, x, out, f) : null;
  if (slope) return slope;
  if (mode === 'no') return slopeBeyond(c, s, x, out) ?? { ...open(x, c.alone, false), surface: f };
  const flat = f.kind === 'flat' ? { f, from: null } : flatBeyond(c, s, x, out);
  if (!flat) return slopeFace(c, s, x, out, f);
  const choice = f.kind === 'slope' && steps(c, s, x, out, f) ? ({ choice: true } as const) : {};
  if (choice.choice && wish.upTo === 'slope')
    return { ...slopeFace(c, s, x, out, f), ...choice, ...(flat.from === null ? {} : { fold: flat.from }) };
  const top = zAt(flat.f.plane, atBox(c.frame, s, x));
  // Podhled ve výšce dna: dno na něj navazuje rovnou.
  const own = {
    x,
    top,
    surface: flat.f,
    from: flat.from,
    tilt: 0,
    ...choice,
    ...(flat.from === null ? {} : { under: f }),
  };
  return { join: 'flat', face: top > c.zb + 0.5, ...own };
}

export const freeSide = (x: number, top: number, mode: BeamBoxFace): BoxSide => open(x, top, mode !== 'no');
