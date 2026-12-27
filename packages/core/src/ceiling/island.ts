// Ostrůvek s LED (náčrt uživatele 27. 12. 2026): obdélníkové těleso nahoře uzavřené policí, nad ním zapuštěný krček a na
// polici LED pásek dokola. Není to nový druh prvku, jen obrys, výška a tvar hrany podhledu čtené jako šest čísel.
import type { Id } from '../ids/index.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { CeilingEdgeType } from './edge-types.ts';
import { ceilingRuns } from './edges.ts';
import { ringBox } from './edge-carry.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import { boxOf, boxPoints, wallsAround, type LevelBox } from './level-box.ts';
import { moved } from './level-snap.ts';
import { levelAt } from './pick.ts';
import { hasArcs } from './ring.ts';
import { insidePolys } from './segments.ts';
import { solvedCeilings, type CeilingSolved } from './solve.ts';
import { BASE_LEVEL, type CeilingRing } from './types.ts';

/** Míry ostrůvku (mm) tak, jak jsou v náčrtu. */
export interface IslandSizes {
  readonly width: number;
  readonly depth: number;
  /** Výška tělesa a mezera nad ním ke stropu nebo k vyššímu podhledu. */
  readonly body: number;
  readonly gap: number;
  /** O kolik je krček ze všech stran užší než těleso. */
  readonly inset: number;
  readonly radius: number;
}

export const ISLAND_DEFAULTS: IslandSizes = {
  ...{ width: 2000, depth: 2000, body: 100, gap: 100, inset: 100, radius: 0 },
};

/** Meze mír (mm); mezera pod 20 by světlo zavřela. */
export const ISLAND_LIMITS: Readonly<Record<keyof IslandSizes, readonly [number, number]>> = {
  width: [300, 20000],
  depth: [300, 20000],
  body: [30, 400],
  gap: [20, 1000],
  inset: [40, 600],
  radius: [0, 10000],
};

/** Největší poloměr rohu a zapuštění, které se do půdorysu vejdou. */
export const islandRoom = (z: Pick<IslandSizes, 'width' | 'depth'>) => ({
  radius: Math.floor(Math.min(z.width, z.depth) / 2),
  inset: Math.floor(Math.min(z.width, z.depth) / 2 - 50),
});

const NAMES: Readonly<Record<keyof IslandSizes, string>> = {
  width: 'Šířka',
  depth: 'Hloubka',
  body: 'Výška tělesa',
  gap: 'Mezera nad tělesem',
  inset: 'Zapuštění krčku',
  radius: 'Poloměr rohu',
};
export const ISLAND_KEYS = Object.keys(NAMES) as readonly (keyof IslandSizes)[];

/** Proč ostrůvek s těmito mírami nejde; null = jde. */
export function islandProblem(z: IslandSizes): string | null {
  const most = islandRoom(z);
  for (const k of ISLAND_KEYS) {
    const [min, limit] = ISLAND_LIMITS[k];
    const max = k === 'radius' || k === 'inset' ? Math.min(limit, most[k]) : limit;
    if (!(z[k] >= min && z[k] <= max)) return `${NAMES[k]}: hodnota jde od ${min} do ${max} mm`;
  }
  return null;
}

/** Obdélník posunutý tak, aby nevlezl do stěny; větší než místnost zůstane, kde je. */
export function keptInside(plan: readonly PlanePolygon[], b: LevelBox): LevelBox {
  const w = wallsAround(plan, b);
  const by = (lo: number, hi: number, min: number, max: number) =>
    hi - lo > max - min ? 0 : lo < min ? min - lo : hi > max ? max - hi : 0;
  return moved(b, { x: by(b.x0, b.x1, w.x0, w.x1), y: by(b.y0, b.y1, w.y0, w.y1) });
}

export interface Island extends IslandSizes {
  readonly ceilingId: Id;
  readonly levelId: Id;
  readonly edge: CeilingEdgeType;
  readonly box: LevelBox;
}

/** Jen šest měr ostrůvku, bez toho, kde a z čeho je. */
export const islandSizes = ({ width, depth, body, gap, inset, radius }: IslandSizes): IslandSizes => ({
  ...{ width, depth, body, gap, inset, radius },
});

/** Je tvar obdélník ve směru os? */
export const isBoxRing = (pts: readonly Vec2[]): boolean =>
  pts.length === 4 &&
  boxPoints(boxOf(pts)).every((q) => pts.some((p) => Math.hypot(p.x - q.x, p.y - q.y) < 1));

function ringOfLevel(s: CeilingSolved, levelId: Id): CeilingRing | null {
  const o = s.ceiling.outline;
  if (levelId === BASE_LEVEL) return o.kind === 'own' && !o.holes?.length ? o : null;
  const shape = s.levels.find((l) => l.id === levelId)?.level?.shape;
  return shape?.kind === 'own' ? shape : null;
}

/** Úroveň podhledu jako ostrůvek s LED; null = má jiný tvar nebo jinou hranu. */
export function islandOf(m: Model, s: CeilingSolved, levelId: Id): Island | null {
  const ring = ringOfLevel(s, levelId);
  if (!ring || hasArcs(ring) || !isBoxRing(ring.points)) return null;
  // Strana přisazená ke stěně krček ani pásek nemá, ostrůvek to pořád je.
  const runs = ceilingRuns(m, s).filter((r) => r.levelId === levelId && !r.wall);
  const [first] = runs;
  if (!first || runs.some((r) => r.type.id !== first.type.id)) return null;
  const { type } = first;
  if (type.kind !== 'led' || type.strip !== 'shelf') return null;
  const box = ringBox(ring);
  const [body, inset] = [type.height ?? 0, type.width ?? 0];
  // Pod podhledem ve víc výškách platí ta nejnižší z nich.
  const rise = Math.min(...runs.map((r) => r.top - r.bottom));
  return {
    ceilingId: s.ceiling.id,
    levelId,
    edge: type,
    box,
    width: box.x1 - box.x0,
    depth: box.y1 - box.y0,
    body,
    gap: rise - body,
    inset,
    radius: ring.radius ?? 0,
  };
}

/** Podhled nad bodem, do kterého se ostrůvek zavěsí, a úroveň, která tam je; null = holý strop. */
export function islandHost(m: Model, storeyId: Id, at: Vec2): { solved: CeilingSolved; levelId: Id } | null {
  const here = solvedCeilings(m)
    .filter((s) => s.ceiling.storeyId === storeyId && insidePolys(at, s.plan))
    .sort((a, b) => a.bottom - b.bottom)[0];
  const levelId = here && levelAt(here, at);
  return here && levelId ? { solved: here, levelId } : null;
}
