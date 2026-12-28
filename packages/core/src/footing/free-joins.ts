// Napojení pasů kreslených čarou (návrh základů 3.1): vztah stěn nemají, proto se spojí podle polohy. Konec na konci
// jiného pasu = roh, konec v šířce jiného pasu = T. Konec s ručním přesahem se nenapojuje (samostatný pas,
// který vznikl z pasu pod stěnou, tak zůstane, kde je). Nic se neukládá.
import {
  cross,
  dist,
  dot,
  endPoint,
  nearestOnPath,
  pathLength,
  type PathEnd,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { stationAt } from '../opening/along.ts';
import { canJoinStatus, inwardDir } from '../wall/auto-connect.ts';
import type { ConnectionType } from '../relation/types.ts';
import { mainWidth, ownWidth } from './resolve.ts';
import type { StripInput } from './strips.ts';

export interface FreeJoin {
  readonly id: Id;
  /** Pas, jehož konec se napojuje. */
  readonly related: { readonly id: Id; readonly at: ConnectionType };
  /** Pas, na který se napojí. */
  readonly relating: { readonly id: Id; readonly at: ConnectionType };
}

const ENDS = ['start', 'end'] as const;
const TYPE = { start: 'ATSTART', end: 'ATEND' } as const;
/** Shoda bodů (mm) a nejmenší úhel T styku (sinus, asi 3°). */
const TOL = 1;
const PARALLEL = 0.05;

/** Spojí se jen pasy téže varianty; nový s bouraným ne (jako stěny). */
const sameWorld = (a: StripInput, b: StripInput) =>
  canJoinStatus(a.status, b.status) && JSON.stringify(a.variant) === JSON.stringify(b.variant);

const openEnd = (s: StripInput, end: PathEnd) => s.free && s.values.ends[end === 'start' ? 0 : 1] === null;

/** Leží bod v šířce pasu `o` mimo jeho konce a jde napojovaný pas jiným směrem? */
function onBody(o: StripInput, p: Vec2, dir: Vec2): number | null {
  const { path, width } = o.base;
  const hit = nearestOnPath(path, p);
  const len = pathLength(path);
  const at = hit.t * len;
  if (at < TOL || at > len - TOL) return null;
  const half = ownWidth(o.type, o.values, width, mainWidth(o.type, width)) / 2;
  if (hit.distance > half + TOL) return null;
  return Math.abs(cross(stationAt(path, at).tangent, dir)) < PARALLEL ? null : hit.distance;
}

/** Jde pas `o` od svého konce `e` týmž směrem? Leží pak na napojovaném pasu a roh s ním netvoří (R2812-6). */
function alongside(o: StripInput, e: PathEnd, dir: Vec2): boolean {
  const d = inwardDir(o.base.path, e);
  return dot(d, dir) > 0 && Math.abs(cross(d, dir)) < PARALLEL;
}

/** Na co se napojí konec pasu: konce jiných pasů ve stejném bodě, jinak nejbližší pas, v jehož šířce leží. */
function joinsOf(s: StripInput, end: PathEnd, others: readonly StripInput[]): FreeJoin['relating'][] {
  const p = endPoint(s.base.path, end);
  const dir = inwardDir(s.base.path, end);
  const corner = others.flatMap((o) =>
    ENDS.filter(
      (e) => (o.wall || openEnd(o, e)) && dist(endPoint(o.base.path, e), p) <= TOL && !alongside(o, e, dir),
    ).map((e) => ({ id: o.id, at: TYPE[e] })),
  );
  if (corner.length) return corner;
  const near = others
    .flatMap((o) => {
      const d = onBody(o, p, dir);
      return d === null ? [] : [{ id: o.id, d }];
    })
    .sort((a, b) => a.d - b.d)[0];
  return near ? [{ id: near.id, at: 'ATPATH' }] : [];
}

export function freeJoins(strips: readonly StripInput[]): FreeJoin[] {
  const seen = new Set<string>();
  return strips.flatMap((s) =>
    ENDS.filter((e) => openEnd(s, e)).flatMap((end) =>
      joinsOf(
        s,
        end,
        strips.filter((o) => o.id !== s.id && o.storeyId === s.storeyId && sameWorld(s, o)),
      ).flatMap((relating): FreeJoin[] => {
        const own = { id: s.id, at: TYPE[end] };
        // Roh dvou kreslených pasů najdou oba konce, napojení je jedno.
        const id = [own, relating]
          .map((x) => `${x.id}@${x.at}`)
          .sort()
          .join('|');
        if (seen.has(id)) return [];
        seen.add(id);
        return [{ id, related: own, relating }];
      }),
    ),
  );
}
