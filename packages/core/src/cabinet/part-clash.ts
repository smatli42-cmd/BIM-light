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
import { cabinetCustomParts, fittingParts, fittingProblem } from './custom-parts.ts';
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
  if (s.bulk === null) return [];
  const whole = solidPlan(s.bulk ? { ...s, faces: s.bulk } : s);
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

/** Průnik dvojice díl × dílec: rozsah výšek, půdorysná hloubka a místo. */
export interface Overlap {
  readonly z0: number;
  readonly z1: number;
  readonly wide: number;
  readonly at: Vec2;
}

/** Průnik jedné vrstvy; null = jen dotyk. */
export function overlap(f: Pick<CabinetFrame, 'ex' | 'ey'>, a: SolidPlan, b: SolidPlan): Overlap | null {
  const [z0, z1] = [Math.max(a.z0, b.z0), Math.min(a.z1, b.z1)];
  if (z1 - z0 <= TOL || !boxesMeet(a.box, b.box)) return null;
  const x = clipConvex(a.hull, b.hull);
  if (x.length < 3 || area(x) < MIN_AREA) return null;
  const wide = Math.min(width(x, f.ex), width(x, f.ey));
  if (wide <= TOL) return null;
  const k = boxOfPts(x);
  return { z0, z1, wide, at: { x: (k.min.x + k.max.x) / 2, y: (k.min.y + k.max.y) / 2 } };
}

/** Vrstvy téhož nárazu dohromady – jinak by hloubka nikdy nepřesáhla výšku vrstvy. */
export const joined = (a: Overlap | undefined, b: Overlap): Overlap =>
  a
    ? {
        z0: Math.min(a.z0, b.z0),
        z1: Math.max(a.z1, b.z1),
        wide: Math.max(a.wide, b.wide),
        at: b.wide > a.wide ? b.at : a.at,
      }
    : b;

/** Nárazy vlastních dílů do ostatních dílců kusu (nejhlubší průnik na dvojici díl × dílec). */
export function partHits(m: Model, c: Cabinet): PartHit[] {
  const parts = cabinetCustomParts(m, c);
  if (!parts.length) return [];
  const f = cabinetFrame(m, c);
  // Pěna a podklad jsou celé v potahu – stačí jeho obrys.
  const plans = cabinetSolids(m, c)
    .filter((s) => !s.inside)
    .flatMap(cabinetSolidPlans);
  const idOf = (p: SolidPlan) => (p.solid as CabinetSolid).boardId;
  const own = new Set(parts.map((p) => p.id));
  const boards = plans.filter((p) => !own.has(idOf(p)));
  return parts.flatMap((part, i) => {
    const by = new Map<string, Overlap>();
    // Čalounění se hlídá i proti ostatním vlastním dílům (sedák × opěrák), každá dvojice jednou.
    const before = new Set(parts.slice(0, i).map((p) => p.id));
    const soft = parts.filter((p) => p !== part && (p.mount !== 'upholstery' || before.has(p.id)));
    const others = part.mount === 'upholstery' ? new Set(soft.map((p) => p.id)) : null;
    const against = others ? [...boards, ...plans.filter((p) => others.has(idOf(p)))] : boards;
    for (const a of plans.filter((p) => idOf(p) === part.id))
      for (const b of against) {
        const boardId = idOf(b);
        const hit = boardId === part.hostId ? null : overlap(f, a, b);
        if (hit) by.set(boardId, joined(by.get(boardId), hit));
      }
    return [...by].map(([boardId, x]) => ({
      ...{ part, boardId, at: x.at },
      depth: Math.min(x.z1 - x.z0, x.wide),
    }));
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

/** Podpěry a čalounění, které po změně desky nebo šablony nesedí (příkaz kování takové nezaloží). */
function badFittings(m: Model, c: Cabinet): PartClash[] {
  return (c.fittings ?? []).flatMap((x) => {
    const why = fittingProblem(m, c, x);
    if (!why) return [];
    const f = cabinetFrame(m, c);
    const ids = { cabinetId: c.id, otherId: c.id };
    const part = fittingParts(m, c, f, x)[0];
    const origin = part?.frame.origin ?? f.origin;
    return [
      {
        ...{ kind: 'partClash' as const, ...ids, at: { x: origin.x, y: origin.y } },
        depth: Math.round(part?.box.dy ?? 0),
        message: `${c.mark || c.name}: ${why}`,
      },
    ];
  });
}

/** Do čeho díl naráží: dílec, jiný vlastní díl, úchytka na čalounění nebo jiné kování. */
function hitText(c: Cabinet, all: readonly PlacedPart[], h: PartHit, what: string): string {
  const front = h.boardId.startsWith('handle:') ? h.boardId.slice('handle:'.length) : null;
  if (front && h.part.mount === 'upholstery') {
    const name = c.boards.find((b) => b.id === front)?.name ?? '';
    return `úchytka na dílci ${name} je na čalouněné ploše – zmenši čalounění odsazením, nebo úchytku posuň či odeber`;
  }
  const other = all.find((p) => p.id === h.boardId);
  const board =
    c.boards.find((b) => b.id === h.boardId)?.name ??
    (other && `${PART_MOUNT_NAMES[other.mount]} ${other.type.name}`) ??
    'kování';
  return `${what} naráží do dílce ${board} o ${Math.round(h.depth)} mm`;
}

/** Hlášky nárazů jednoho kusu; stejné kusy podpěr dohromady. */
export function partClashes(m: Model, c: Cabinet): PartClash[] {
  const all = cabinetCustomParts(m, c);
  const by = new Map<string, PartHit[]>();
  for (const h of partHits(m, c)) {
    const key = `${h.part.type.id}|${h.boardId}`;
    by.set(key, [...(by.get(key) ?? []), h]);
  }
  const hits = [...by.values()].flatMap((hits) => {
    const worst = hits.reduce((a, b) => (b.depth > a.depth ? b : a));
    const what = `${PART_MOUNT_NAMES[worst.part.mount]} ${worst.part.type.name}`;
    const n = hits.length > 1 ? ` (${hits.length} ks)` : '';
    return [
      {
        kind: 'partClash' as const,
        cabinetId: c.id,
        otherId: c.id,
        depth: Math.round(worst.depth),
        at: worst.at,
        message: `${c.mark || c.name}: ${hitText(c, all, worst, `${what}${n}`)}`,
      },
    ];
  });
  return [...hits, ...badFittings(m, c)];
}
