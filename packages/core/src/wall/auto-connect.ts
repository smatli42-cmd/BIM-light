// Samočinné napojení konce stěny (základ 24), stejné pro myš i pro AI: konec na volném konci
// jiné stěny = roh (ATSTART / ATEND), konec na líci nebo ose jiné stěny = T napojení (ATPATH).
import {
  cross,
  dist,
  endPoint,
  mul,
  nearestOnPath,
  norm,
  pathIntersections,
  pointAt,
  sub,
  tangentAt,
  type Path,
  type PathEnd,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { ResolvedHeight } from '../model/height.ts';
import type { Model, Status } from '../model/types.ts';
import type { ConnectionType } from '../relation/types.ts';
import { usableModel } from '../draw-guard/drawable.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallGeometry } from './geometry.ts';
import { allWalls, connectionsOf, endToType, findWall, sidesFor, wallSection } from './queries.ts';
import type { Wall } from './types.ts';

/** Tolerance shody bodu (mm). */
export const CONNECT_TOL = 1;

export interface AutoLink {
  readonly wallId: Id;
  readonly at: ConnectionType;
}

/**
 * Smí se stěny napojit podle stavu (fáze)? Nová a bouraná nikdy (nová příčka přes bouranou nesmí
 * po zbourání zůstat přerušená – pokyn uživatele 2026-11-26). Stávající se napojuje s oběma.
 */
export const canJoinStatus = (a: Status, b: Status): boolean =>
  !((a === 'new' && b === 'demolished') || (a === 'demolished' && b === 'new'));

/** Je konec stěny volný (bez napojení)? */
export const isFreeEnd = (m: Model, wallId: Id, end: PathEnd): boolean =>
  !connectionsOf(m, wallId).some((c) => sidesFor(c, wallId).own.at === endToType(end));

/** Směr nové stěny od jejího konce dovnitř stěny (pro výběr hostitele v T). */
export function inwardDir(path: Path, end: PathEnd): Vec2 {
  const t = tangentAt(path, end);
  return end === 'start' ? t : mul(t, -1);
}

/** Hostitel v T nesmí být se stěnou rovnoběžný (sin úhlu pod ~3°). */
const PARALLEL = 0.05;

/** Směr stěny v místě bodu `p` (u oblouku tečna tam, ne na jeho konci). */
function directionNear(path: Path, p: Vec2): Vec2 {
  const { t } = nearestOnPath(path, p);
  return norm(sub(pointAt(path, t + 1e-4), pointAt(path, t - 1e-4)));
}

/**
 * Může bod ležet na líci nebo ose stěny? Rovná stěna má líce rovnoběžné s referenční čárou, takže bod dál od
 * její přímky než nejvzdálenější líc na nich neleží a geometrie s napojením se nepočítá (fronta 10-2).
 * Oblouk a lichoběžník se počítají vždy.
 */
function mayTouch(model: Model, w: Wall, p: Vec2): boolean {
  if (w.path.kind !== 'line' || w.taper) return true;
  const { ref, opp, axis } = wallSection(model, w).faces;
  const reach = Math.max(Math.abs(ref), Math.abs(opp), Math.abs(axis)) + CONNECT_TOL + 1;
  return !(Math.abs(cross(tangentAt(w.path, 'start'), sub(p, w.path.start))) > reach);
}

/** Potkává se stěna výškou s druhou (stěna, nebo mm nad ±0)? Dotyk nestačí; vadná stěna se neposuzuje. */
function meets(model: Model, w: Wall, other: Wall | ResolvedHeight): boolean {
  const levels = (x: Wall) => (usableModel(model).elements[x.id] ? wallHeight(model, x) : null);
  const o = levels(w);
  const h = 'id' in other ? levels(other) : other;
  if (!o || !h) return true;
  return Math.min(o.top, h.top) - Math.max(o.bottom, h.bottom) > CONNECT_TOL;
}

/**
 * Kam se napojí konec ležící v bodě `p` na podlaží; null = nikam. Roh má přednost před T.
 * `status` = stav nové stěny (nová se nenapojí na bouranou). `dir` = směr nové stěny od tohoto konce: rovnoběžná stěna se jako hostitel v T přeskočí
 * (bod ve vnějším rohu leží na lících dvou stěn, napojit se má na tu kolmou). `height` = výška nové stěny:
 * stěna, se kterou se výškově nepotká, se přeskočí.
 */
export function connectionAt(
  model: Model,
  storeyId: Id,
  p: Vec2,
  exclude: readonly Id[] = [],
  dir?: Vec2,
  status: Status = 'new',
  height?: ResolvedHeight,
): AutoLink | null {
  const walls = allWalls(model).filter(
    // Stěna z obrysu se nenapojuje (STAV-steny-tvar), překryv řeší priorita materiálu.
    (w) =>
      w.storeyId === storeyId && !exclude.includes(w.id) && !w.outline && canJoinStatus(w.status, status),
  );
  return linkTo(model, walls, p, dir, height);
}

/** Napojení bodu `p` na jednu ze stěn `walls` (viz `connectionAt`). */
function linkTo(
  model: Model,
  walls: readonly Wall[],
  p: Vec2,
  dir?: Vec2,
  height?: ResolvedHeight,
): AutoLink | null {
  const fits = (w: Wall) => !height || meets(model, w, height);
  for (const w of walls)
    for (const end of ['start', 'end'] as const) {
      if (dist(endPoint(w.path, end), p) <= CONNECT_TOL && isFreeEnd(model, w.id, end) && fits(w))
        return { wallId: w.id, at: endToType(end) };
    }
  const usable = usableModel(model);
  for (const w of walls) {
    if (!usable.elements[w.id] || !mayTouch(usable, w, p)) continue;
    const g = wallGeometry(usable, w);
    const on = (['ref', 'opp', 'axis'] as const).some(
      (f) => nearestOnPath(g.faces[f], p).distance <= CONNECT_TOL,
    );
    if (!on) continue;
    if ((dir && Math.abs(cross(directionNear(w.path, p), dir)) < PARALLEL) || !fits(w)) continue;
    return { wallId: w.id, at: 'ATPATH' };
  }
  return null;
}

/**
 * Volné konce stávajících stěn, které leží na líci nebo ose nové stěny `host` (už je v modelu): napojí se
 * na ni v T, aby výsledek nezávisel na pořadí kreslení (Revit, fronta DS2-4). Stěnu, ke které už `host`
 * svým koncem dosedá, vynechá.
 */
export function freeEndsOn(model: Model, host: Wall): { wallId: Id; end: PathEnd }[] {
  if (host.outline) return [];
  const sides = connectionsOf(model, host.id).map((c) => sidesFor(c, host.id).other);
  const under = new Set(sides.filter((o) => o.at === 'ATPATH').map((o) => o.wallId));
  return allWalls(model)
    .filter((w) => w.id !== host.id && w.storeyId === host.storeyId && !w.outline && !under.has(w.id))
    .filter((w) => canJoinStatus(w.status, host.status))
    .flatMap((w) =>
      (['start', 'end'] as const)
        .filter(
          (end) => linkTo(model, [host], endPoint(w.path, end), inwardDir(w.path, end))?.at === 'ATPATH',
        )
        .filter((end) => isFreeEnd(model, w.id, end) && meets(model, w, host))
        .map((end) => ({ wallId: w.id, end })),
    );
}

/** Rovné úsečky, jejichž obálky se míjejí, se neprotnou (levná zkouška před výpočtem průsečíku). */
function apart(a: Path, b: Path): boolean {
  if (a.kind !== 'line' || b.kind !== 'line') return false;
  const miss = (k: 'x' | 'y') =>
    Math.max(a.start[k], a.end[k]) < Math.min(b.start[k], b.end[k]) - CONNECT_TOL ||
    Math.max(b.start[k], b.end[k]) < Math.min(a.start[k], a.end[k]) - CONNECT_TOL;
  return miss('x') || miss('y');
}

/**
 * Stěny podlaží, které křivka protíná uprostřed (dál než `CONNECT_TOL` od konců obou) a se kterými
 * stěna `wallId` ještě nemá žádné napojení: kreslení přes stěnu = kříž X (plán stěn Z2).
 */
export function crossingWalls(model: Model, storeyId: Id, path: Path, wallId?: Id): Id[] {
  const linked = new Set(
    wallId ? connectionsOf(model, wallId).map((c) => sidesFor(c, wallId).other.wallId) : [],
  );
  const inside = (q: Vec2, p: Path) => dist(q, p.start) > CONNECT_TOL && dist(q, p.end) > CONNECT_TOL;
  const own = findWall(model, wallId);
  return allWalls(model)
    .filter((w) => w.storeyId === storeyId && w.id !== wallId && !linked.has(w.id) && !w.outline)
    .filter((w) => !own || canJoinStatus(w.status, own.status))
    .filter((w) => !apart(path, w.path))
    .filter((w) => pathIntersections(path, w.path).some((q) => inside(q, path) && inside(q, w.path)))
    .filter((w) => !own || meets(model, w, own))
    .map((w) => w.id);
}
