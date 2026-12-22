// Samočinné napojení konce stěny (základ 24), stejné pro myš i pro AI: konec na volném konci
// jiné stěny = roh (ATSTART / ATEND), konec na líci nebo ose jiné stěny = T napojení (ATPATH).
import {
  cross,
  dist,
  endPoint,
  mul,
  nearestOnPath,
  pathIntersections,
  sub,
  tangentAt,
  type Path,
  type PathEnd,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model, Status } from '../model/types.ts';
import type { ConnectionType } from '../relation/types.ts';
import { usableModel } from '../draw-guard/drawable.ts';
import { wallGeometry } from './geometry.ts';
import { allWalls, connectionsOf, endToType, sidesFor, wallSection } from './queries.ts';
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

/**
 * Kam se napojí konec ležící v bodě `p` na podlaží; null = nikam. Roh má přednost před T.
 * `status` = stav nové stěny (nová se nenapojí na bouranou). `dir` = směr nové stěny od tohoto konce: rovnoběžná stěna se jako hostitel v T přeskočí
 * (bod ve vnějším rohu leží na lících dvou stěn, napojit se má na tu kolmou).
 */
export function connectionAt(
  model: Model,
  storeyId: Id,
  p: Vec2,
  exclude: readonly Id[] = [],
  dir?: Vec2,
  status: Status = 'new',
): AutoLink | null {
  const walls = allWalls(model).filter(
    // Stěna z obrysu se nenapojuje (STAV-steny-tvar), překryv řeší priorita materiálu.
    (w) =>
      w.storeyId === storeyId && !exclude.includes(w.id) && !w.outline && canJoinStatus(w.status, status),
  );
  for (const w of walls)
    for (const end of ['start', 'end'] as const) {
      if (dist(endPoint(w.path, end), p) <= CONNECT_TOL && isFreeEnd(model, w.id, end))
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
    const hit = nearestOnPath(w.path, p);
    const t = tangentAt(w.path, hit.t < 0.5 ? 'start' : 'end');
    if (dir && Math.abs(cross(t, dir)) < PARALLEL) continue;
    return { wallId: w.id, at: 'ATPATH' };
  }
  return null;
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
  const status = wallId ? model.elements[wallId]?.status : undefined;
  return allWalls(model)
    .filter((w) => w.storeyId === storeyId && w.id !== wallId && !linked.has(w.id) && !w.outline)
    .filter((w) => !status || canJoinStatus(w.status, status))
    .filter((w) => !apart(path, w.path))
    .filter((w) => pathIntersections(path, w.path).some((q) => inside(q, path) && inside(q, w.path)))
    .map((w) => w.id);
}
