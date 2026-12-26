// Náraz háčků, lišty, úchytů a konzolí na zvolené straně desky (menu nábytku E3): do dílce téhož kusu (police za
// háčkem), do stěny a do sousedního kusu. Kování na přední ploše bez zadané strany se nehlídá, jako dřív.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { area, boxesMeet, clipConvex, type Box2, type SolidPlan } from '../stair/clash-geom.ts';
import type { PartClash } from './part-clash.ts';
import { isTurned } from './fitting-side.ts';
import { FITTING_NAMES, FITTING_PREFIX, fittingPickId, type CabinetFitting } from './fittings.ts';
import type { CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

const TOL = 2;
const MIN_AREA = 20;

/** Do čeho může kování narazit: stěna nebo dílec, s obrysem v půdorysu a výškami. */
export interface Obstacle {
  readonly otherId: Id;
  /** Dílec téhož kusu, na kterém kování je, se přeskočí. */
  readonly boardId?: string;
  readonly name: string;
  readonly hull: readonly Vec2[];
  readonly box: Box2;
  readonly z0: number;
  readonly z1: number;
}

const width = (p: readonly Vec2[], n: Vec2) => {
  const d = p.map((q) => q.x * n.x + q.y * n.y);
  return Math.max(...d) - Math.min(...d);
};
const boardOf = (p: SolidPlan) => (p.solid as CabinetSolid).boardId;

export function planHit(
  a: Omit<SolidPlan, 'solid'>,
  o: Obstacle,
  axes: readonly [Vec2, Vec2],
): { depth: number; at: Vec2 } | null {
  const high = Math.min(a.z1, o.z1) - Math.max(a.z0, o.z0);
  if (high <= TOL || !boxesMeet(a.box, o.box)) return null;
  const x = clipConvex(a.hull, o.hull);
  if (x.length < 3 || area(x) < MIN_AREA) return null;
  const depth = Math.min(high, width(x, axes[0]), width(x, axes[1]));
  const n = x.length;
  const at = { x: x.reduce((s, q) => s + q.x, 0) / n, y: x.reduce((s, q) => s + q.y, 0) / n };
  return depth > TOL ? { depth, at } : null;
}

export const turnedFittings = (c: Cabinet): CabinetFitting[] =>
  (c.fittings ?? []).filter((f) => !f.typeId && (f.kind === 'led' || isTurned(c, f)));

/** Nárazy kování kusu `c` (tělesa `plans` v půdorysu) do překážek; za každou dvojici jedna hláška. */
export function fittingHits(
  c: Cabinet,
  axes: readonly [Vec2, Vec2],
  plans: readonly SolidPlan[],
  obstacles: readonly Obstacle[],
): PartClash[] {
  return turnedFittings(c).flatMap((f) => {
    const own = plans.filter(
      (p) => boardOf(p).startsWith(FITTING_PREFIX) && fittingPickId(boardOf(p)) === FITTING_PREFIX + f.id,
    );
    const host = c.boards.find((b) => b.id === f.host)?.name ?? f.host;
    const by = new Map<string, PartClash>();
    for (const o of obstacles) {
      if (o.otherId === c.id && o.boardId === f.host) continue;
      for (const p of own) {
        const h = planHit(p, o, axes);
        const key = `${o.otherId}|${o.boardId ?? ''}`;
        const depth = Math.round(h?.depth ?? 0);
        if (!h || (by.get(key)?.depth ?? 0) >= depth) continue;
        const message = `${c.mark || c.name}: ${FITTING_NAMES[f.kind]} na dílci ${host} naráží do ${o.name} o ${depth} mm`;
        by.set(key, { kind: 'partClash', cabinetId: c.id, otherId: o.otherId, depth, at: h.at, message });
      }
    }
    return [...by.values()];
  });
}

/** Dílce kusu jako překážky (jeho ostatní kování a vlastní díly ne). */
export const boardObstacles = (c: Cabinet, plans: readonly SolidPlan[], own: boolean): Obstacle[] =>
  plans.flatMap((p) => {
    const b = c.boards.find((x) => x.id === boardOf(p));
    if (!b) return [];
    const name = own ? `dílce ${b.name}` : `kusu ${c.mark || c.name}`;
    const { hull, box, z0, z1 } = p;
    return [{ otherId: c.id, ...(own && { boardId: b.id }), name, hull, box, z0, z1 }];
  });
