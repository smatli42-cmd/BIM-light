// Příčka kolmo na kaslík v klesající šikmině (nález z praxe 1. 1. 2027): mezi rovným stropem a čelem kaslíku vyřízne i vrstvy
// střechy, do své výšky a podle priority materiálů stejně jako strop (junction/ceiling-wall.ts). Jinde v šikmině střechu
// neřeže, tam se ke střeše připojuje.
import { convexParts } from '../stair/polyline.ts';
import type { Vec2 } from '../geometry/index.ts';
import { joinRank } from '../join-priority/rank.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model, Status } from '../model/types.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { allWalls, homeSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { ccwRing } from './ring.ts';

/** Stěna s pevnou výškou: vypuklé kusy jejího tělesa a priorita jádra. */
export interface CuttingWall {
  readonly parts: readonly (readonly HalfSpace[])[];
  readonly core: number;
}

/** Svislé roviny obrysu proti směru hodin, uvnitř ≥ 0. */
const inside = (ring: readonly Vec2[]): HalfSpace[] =>
  ring.flatMap((p, i): HalfSpace[] => {
    const q = ring[(i + 1) % ring.length] as Vec2;
    const l = Math.hypot(q.x - p.x, q.y - p.y);
    if (l < 1e-6) return [];
    const n = { x: -(q.y - p.y) / l, y: (q.x - p.x) / l, z: 0 };
    return [{ n, k: n.x * p.x + n.y * p.y }];
  });

function cutting(m: Model, w: Wall): CuttingWall[] {
  const { bottom, top } = resolveHeight(m, w.height);
  const up = { x: 0, y: 0, z: 1 };
  const between: HalfSpace[] = [
    { n: up, k: bottom },
    { n: { x: 0, y: 0, z: -1 }, k: -top },
  ];
  const spans = homeSection(m, w).layers.filter((s) => s.layer.function === 'core');
  return [
    {
      parts: convexParts(ccwRing(wallFootprint(m, w))).map((r) => [...inside(r), ...between]),
      core: Math.max(0, ...spans.map((s) => joinRank(m, s.layer.materialId))),
    },
  ];
}

/** Stěny, které mohou řezat vrstvy střechy u kaslíku; připojená ke střeše pod ní končí a neřeže nic. */
export const cuttingWalls = (m: Model, status: Status): CuttingWall[] =>
  allWalls(m)
    .filter((w) => w.variant.kind === 'main' && !w.roofAttach && canJoinStatus(w.status, status))
    .flatMap((w) => {
      try {
        return cutting(m, w);
      } catch {
        return [];
      }
    });
