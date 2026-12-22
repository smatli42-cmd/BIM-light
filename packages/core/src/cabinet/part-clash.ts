// Kolize vlastních dílů nábytku (STAV-tvary-3d D 6): podpěra nebo podnož, která zasahuje do jiného dílce téhož
// kusu (police pod konzolí, zásuvka v podnoži). Šikmé a oblé díly se porovnávají po vodorovných vrstvách, ať
// prostor mezi rameny rámu není plný. Dílec, na kterém díl sedí, kolize není.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { clipPoly } from '../beam/vec3.ts';
import type { Id } from '../ids/index.ts';
import { PART_MOUNT_NAMES } from '../item-template/furniture-part.ts';
import { placedMesh } from '../item/mesh-place.ts';
import { cutMesh, type MeshView } from '../mesh/index.ts';
import type { Model } from '../model/types.ts';
import {
  area,
  boxesMeet,
  boxOfPts,
  clipConvex,
  hull,
  solidPlan,
  type SolidPlan,
} from '../stair/clash-geom.ts';
import type { PlacedPart } from './custom-part.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import { cabinetFrame, type CabinetFrame } from './frame.ts';
import { cabinetSolids, type CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

/** Výška vrstvy a jejich největší počet na těleso. */
const LAYER = 25;
const MAX_LAYERS = 40;
const TOL = 2;
const MIN_AREA = 100;

const planOf = (solid: CabinetSolid, ring: readonly Vec2[], z0: number, z1: number): SolidPlan => {
  const h = hull(ring);
  return { solid, hull: h, box: boxOfPts(h), z0, z1 };
};

/** Pohled shora pro vodorovné řezy sítě. */
const TOP: MeshView = { flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => -p.z };

/** Půdorysné obálky tělesa; vlastní díl po vrstvách, dílec jednou obálkou. */
export function cabinetSolidPlans(s: CabinetSolid): SolidPlan[] {
  const whole = solidPlan(s);
  const { z0, z1 } = whole;
  if (!s.part || whole.hull.length < 3) return [whole];
  const n = Math.min(MAX_LAYERS, Math.max(1, Math.ceil((z1 - z0) / LAYER)));
  const step = (z1 - z0) / n;
  const mesh = s.mesh && placedMesh(s.mesh.local, s.mesh.place);
  return Array.from({ length: n }, (_, i) => [z0 + i * step, z0 + (i + 1) * step] as const).flatMap(
    ([lo, hi]): SolidPlan[] => {
      if (mesh) return cutMesh(mesh, TOP, -(lo + hi) / 2).map((p) => planOf(s, p.outer, lo, hi));
      const above = (p: Vec3) => p.z - lo;
      const below = (p: Vec3) => hi - p.z;
      const pts = s.faces.flatMap((f) => clipPoly(clipPoly([...f], above), below));
      return pts.length < 3 ? [] : [planOf(s, pts, lo, hi)].filter((x) => x.hull.length >= 3);
    },
  );
}

export interface PartHit {
  readonly part: PlacedPart;
  readonly boardId: string;
  readonly depth: number;
  readonly at: Vec2;
}

const width = (p: readonly Vec2[], n: Vec2) => {
  const d = p.map((q) => q.x * n.x + q.y * n.y);
  return Math.max(...d) - Math.min(...d);
};

/** Průnik obálek: nejmenší rozměr (mm) a místo; null = jen dotyk. */
function overlap(f: CabinetFrame, a: SolidPlan, b: SolidPlan): { depth: number; at: Vec2 } | null {
  const dz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
  if (dz <= TOL || !boxesMeet(a.box, b.box)) return null;
  const x = clipConvex(a.hull, b.hull);
  if (x.length < 3 || area(x) < MIN_AREA) return null;
  const depth = Math.min(dz, width(x, f.ex), width(x, f.ey));
  if (depth <= TOL) return null;
  const k = boxOfPts(x);
  return { depth, at: { x: (k.min.x + k.max.x) / 2, y: (k.min.y + k.max.y) / 2 } };
}

/** Nárazy vlastních dílů do ostatních dílců kusu (nejhlubší průnik na dvojici díl × dílec). */
export function partHits(m: Model, c: Cabinet): PartHit[] {
  const parts = cabinetCustomParts(m, c);
  if (!parts.length) return [];
  const f = cabinetFrame(m, c);
  const plans = cabinetSolids(m, c).flatMap(cabinetSolidPlans);
  const idOf = (p: SolidPlan) => (p.solid as CabinetSolid).boardId;
  const own = new Set(parts.map((p) => p.id));
  const boards = plans.filter((p) => !own.has(idOf(p)));
  return parts.flatMap((part) => {
    const worst = new Map<string, PartHit>();
    for (const a of plans.filter((p) => idOf(p) === part.id))
      for (const b of boards) {
        const boardId = idOf(b);
        const hit = boardId === part.hostId ? null : overlap(f, a, b);
        if (hit && hit.depth > (worst.get(boardId)?.depth ?? 0))
          worst.set(boardId, { part, boardId, ...hit });
      }
    return [...worst.values()];
  });
}

export interface PartClash {
  readonly kind: 'partClash';
  readonly cabinetId: Id;
  /** Týž kus nábytku – náraz je uvnitř něj. */
  readonly otherId: Id;
  readonly depth: number;
  readonly at: Vec2;
  readonly message: string;
}

/** Hlášky nárazů jednoho kusu; stejné kusy podpěr dohromady. */
export function partClashes(m: Model, c: Cabinet): PartClash[] {
  const by = new Map<string, PartHit[]>();
  for (const h of partHits(m, c)) {
    const key = `${h.part.type.id}|${h.boardId}`;
    by.set(key, [...(by.get(key) ?? []), h]);
  }
  return [...by.values()].flatMap((hits) => {
    const worst = hits.reduce((a, b) => (b.depth > a.depth ? b : a));
    const board = c.boards.find((b) => b.id === worst.boardId)?.name ?? 'kování';
    const what = `${PART_MOUNT_NAMES[worst.part.mount]} ${worst.part.type.name}`;
    const n = hits.length > 1 ? ` (${hits.length} ks)` : '';
    return [
      {
        kind: 'partClash' as const,
        cabinetId: c.id,
        otherId: c.id,
        depth: Math.round(worst.depth),
        at: worst.at,
        message: `${c.mark || c.name}: ${what}${n} naráží do dílce ${board} o ${Math.round(worst.depth)} mm`,
      },
    ];
  });
}
