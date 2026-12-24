// Kde okno / dveře leží ve stěně (počítá se z modelu, základ 4): rovina pohledu ze strany otvírání
// (x zleva doprava), hloubka od vnějšího líce (v) a výška nad ±0,000. Při změně tloušťky stěny se poloha
// rámu přepočítá podle osazení.
import { add, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { arcStep, densifyRing, jambPoint } from '../opening/jamb-map.ts';
import { openingLevels, openingSpan, sillAboveStorey } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { getWall, homeSection, wallSection } from '../wall/queries.ts';
import { fracAt } from '../wall/taper.ts';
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
  /** Výška spodní hrany nad úrovní podlaží (parapet, jak ho vidí uživatel). */
  readonly aboveFloor: number;
  /** Tloušťka stěny (mm). */
  readonly thickness: number;
  /** Offset vnějšího líce a směr dovnitř (+1 / −1 v offsetech stěny). */
  readonly vExt: number;
  readonly inward: 1 | -1;
  /** O kolik počítaný výškový pás stěny přečnívá přes vnější a vnitřní líc (jeden pás = 0). */
  readonly overExt: number;
  readonly overInt: number;
  /** Hloubka vnějšího líce rámu od vnějšího líce stěny (mm). */
  readonly frameDepth: number;
  /** Úsek otvoru po stěně. */
  readonly s0: number;
  readonly s1: number;
  /** Roste x s délkou po stěně? */
  readonly xAlongS: boolean;
}

/** Hloubka vnějšího líce jádra od vnějšího líce (nebo null, když stěna jádro nemá). */
function coreDepth(model: Model, wall: Wall, vExt: number, u = 0): number | null {
  const sec = homeSection(model, wall, u);
  const core = sec.layers.filter((l) => l.layer.function === 'core');
  if (!core.length) return null;
  return Math.min(...core.flatMap((l) => [Math.abs(l.from - vExt), Math.abs(l.to - vExt)]));
}

/** Hloubka rámu od vnějšího líce podle osazení typu (oříznutá do tloušťky stěny). */
function placementDepth(
  model: Model,
  wall: Wall,
  t: WindowType,
  thickness: number,
  vExt: number,
  u = 0,
): number {
  const d = t.frame.depth;
  const p = t.placement;
  const raw =
    p.ref === 'exterior'
      ? p.offset
      : p.ref === 'interior'
        ? thickness - d - p.offset
        : p.ref === 'core'
          ? (coreDepth(model, wall, vExt, u) ?? (thickness - d) / 2) + p.offset
          : (thickness - d) / 2 + p.offset;
  return Math.max(0, Math.min(Math.max(0, thickness - d), raw));
}

/** Poloha výplně otvoru, nebo null (otvor bez výplně / typ chybí). */
export function fillPlace(model: Model, o: Opening): FillPlace | null {
  const fill = o.fill;
  const type = fill ? model.windowTypes[fill.typeId] : undefined;
  if (!fill || !type || o.kind !== 'through') return null;
  const wall = getWall(model, o.hostId);
  const { s0, s1 } = openingSpan(o);
  // Lichoběžníková stěna: líce ve středu otvoru (STAV-steny-tvar).
  const u = fracAt(wall, (s0 + s1) / 2);
  const f = homeSection(model, wall, u).faces;
  // Výškový pás, který vystupuje před pás s rámem (výřez musí projít i jím).
  const here = wallSection(model, wall, undefined, u).faces;
  const open = fill.openSide === 'ref' ? f.ref : f.opp;
  const vExt = fill.openSide === 'ref' ? f.opp : f.ref;
  const inward = Math.sign(open - vExt) >= 0 ? 1 : -1;
  const thickness = Math.abs(open - vExt);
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
    aboveFloor: sillAboveStorey(model, o, wall),
    thickness,
    vExt,
    inward,
    overExt: Math.max(0, (vExt - (fill.openSide === 'ref' ? here.opp : here.ref)) * inward),
    overInt: Math.max(0, ((fill.openSide === 'ref' ? here.ref : here.opp) - open) * inward),
    frameDepth: placementDepth(model, wall, type, thickness, vExt, u),
    s0,
    s1,
    xAlongS,
  };
}

/** Délka po stěně pro x v rovině pohledu. */
export const sOfX = (p: FillPlace, x: number): number => (p.xAlongS ? p.s0 + x : p.s1 - x);

/** Bod výřezu v půdorysu: x v rovině pohledu, v = hloubka od vnějšího líce (líce sledují oblouk). */
export const planPoint = (p: FillPlace, x: number, v: number): Vec2 =>
  jambPoint(p.wall.path, p.opening, sOfX(p, x), p.vExt + p.inward * v);

/** Obrys výřezu v (x, v) převedený do půdorysu, u oblouku zhuštěný, aby nenechal ve stěně zuby. */
export const planRing = (p: FillPlace, poly: readonly Vec2[]): Vec2[] =>
  densifyRing(
    poly,
    arcStep(p.wall.path),
    (q) => q.x,
    (a, b, t) => ({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    }),
  ).map((q) => planPoint(p, q.x, q.y));

/**
 * Bod těla okna (Archicad: okno v oblouku je rovné): v každé hloubce v úsečka mezi oběma ostěními,
 * x úměrně po ní – boky rámu tak leží přesně na ostění i v obloukové stěně (připomínka uživatele
 * 2026-11-30: značka nedosedala). U přímé stěny totéž co planPoint.
 */
export function bodyPoint(p: FillPlace, x: number, v: number): Vec2 {
  if (p.wall.path.kind !== 'arc' || Math.abs(p.wall.path.bulge) < 1e-9) return planPoint(p, x, v);
  const a = planPoint(p, 0, v);
  const b = planPoint(p, p.width, v);
  return add(a, mul(sub(b, a), x / p.width));
}

/** Bod těla okna ve 3D (mm): x, hloubka v od vnějšího líce, výška z nad spodkem otvoru. */
export function worldPoint(p: FillPlace, x: number, v: number, z: number): [number, number, number] {
  const q = bodyPoint(p, x, v);
  return [q.x, q.y, p.bottom + z];
}
