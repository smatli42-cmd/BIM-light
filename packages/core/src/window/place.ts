// Kde okno / dveře leží ve stěně (počítá se z modelu, základ 4): rovina pohledu ze strany otvírání
// (x zleva doprava), hloubka od vnějšího líce (v) a výška nad ±0,000. Při změně tloušťky stěny se poloha
// rámu přepočítá podle osazení.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { pointAtStation } from '../opening/along.ts';
import { openingLevels, openingSpan } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { getWall, wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import type { OpeningFill, WindowType } from './types.ts';

export interface FillPlace {
  readonly opening: Opening;
  readonly fill: OpeningFill;
  readonly type: WindowType;
  readonly wall: Wall;
  /** Šířka a výška stavebního otvoru (mm). */
  readonly width: number;
  readonly height: number;
  /** Spodní hrana otvoru nad ±0,000. */
  readonly bottom: number;
  /** Tloušťka stěny (mm). */
  readonly thickness: number;
  /** Offset vnějšího líce a směr dovnitř (+1 / −1 v offsetech stěny). */
  readonly vExt: number;
  readonly inward: 1 | -1;
  /** Hloubka vnějšího líce rámu od vnějšího líce stěny (mm). */
  readonly frameDepth: number;
  /** Úsek otvoru po stěně. */
  readonly s0: number;
  readonly s1: number;
  /** Roste x s délkou po stěně? */
  readonly xAlongS: boolean;
}

/** Hloubka vnějšího líce jádra od vnějšího líce (nebo null, když stěna jádro nemá). */
function coreDepth(model: Model, wall: Wall, vExt: number): number | null {
  const sec = wallSection(model, wall);
  const core = sec.layers.filter((l) => l.layer.function === 'core');
  if (!core.length) return null;
  return Math.min(...core.flatMap((l) => [Math.abs(l.from - vExt), Math.abs(l.to - vExt)]));
}

/** Hloubka rámu od vnějšího líce podle osazení typu (oříznutá do tloušťky stěny). */
function placementDepth(model: Model, wall: Wall, t: WindowType, thickness: number, vExt: number): number {
  const d = t.frame.depth;
  const p = t.placement;
  const raw =
    p.ref === 'exterior'
      ? p.offset
      : p.ref === 'interior'
        ? thickness - d - p.offset
        : p.ref === 'core'
          ? (coreDepth(model, wall, vExt) ?? (thickness - d) / 2) + p.offset
          : (thickness - d) / 2 + p.offset;
  return Math.max(0, Math.min(Math.max(0, thickness - d), raw));
}

/** Poloha výplně otvoru, nebo null (otvor bez výplně / typ chybí). */
export function fillPlace(model: Model, o: Opening): FillPlace | null {
  const fill = o.fill;
  const type = fill ? model.windowTypes[fill.typeId] : undefined;
  if (!fill || !type || o.kind !== 'through') return null;
  const wall = getWall(model, o.hostId);
  const f = wallSection(model, wall).faces;
  const open = fill.openSide === 'ref' ? f.ref : f.opp;
  const vExt = fill.openSide === 'ref' ? f.opp : f.ref;
  const inward = Math.sign(open - vExt) >= 0 ? 1 : -1;
  const thickness = Math.abs(open - vExt);
  const { s0, s1 } = openingSpan(o);
  // Pohled ze strany otvírání proti stěně: díváme se ve směru −inward·normála; vpravo je pak
  // +tečna, když je směr pohledu +normála (inward = −1).
  const xAlongS = inward < 0;
  return {
    opening: o,
    fill,
    type,
    wall,
    width: o.width,
    height: o.height,
    bottom: openingLevels(model, o, wall).bottom,
    thickness,
    vExt,
    inward,
    frameDepth: placementDepth(model, wall, type, thickness, vExt),
    s0,
    s1,
    xAlongS,
  };
}

/** Délka po stěně pro x v rovině pohledu. */
export const sOfX = (p: FillPlace, x: number): number => (p.xAlongS ? p.s0 + x : p.s1 - x);

/** Bod v půdorysu: x v rovině pohledu, v = hloubka od vnějšího líce. */
export const planPoint = (p: FillPlace, x: number, v: number): Vec2 =>
  pointAtStation(p.wall.path, sOfX(p, x), p.vExt + p.inward * v);

/** Bod ve 3D (mm): x, hloubka v od vnějšího líce, výška z nad spodkem otvoru. */
export function worldPoint(p: FillPlace, x: number, v: number, z: number): [number, number, number] {
  const q = planPoint(p, x, v);
  return [q.x, q.y, p.bottom + z];
}
