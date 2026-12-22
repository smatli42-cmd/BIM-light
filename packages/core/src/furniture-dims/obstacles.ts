// K čemu se u nábytku měří: líce stěn podlaží a sousední nábytek; kus uložený na ploše má místo toho hrany té
// plochy a kusy, které na ní leží. Dveřní křídla, značky ani kóty mezi překážky nepatří. Seznam nezávisí na
// poloze kusu, při tažení se proto počítá jen jednou.
import { toPlan } from '../cabinet/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { faceFrame } from '../item/face-frame.ts';
import { faceOf, type FaceHost, type FaceMount } from '../item/mount-types.ts';
import { sideFrame } from '../item/side-face.ts';
import type { Model } from '../model/types.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { allWalls } from '../wall/queries.ts';
import { allWorktops } from '../worktop/geometry.ts';
import { cabinetPart, itemPart, worktopParts } from './piece.ts';
import type { DimPiece, GapTarget, PiecePart } from './types.ts';

/** Hrana s vnější normálou (míří od hmoty ven). */
export interface FacingEdge {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly n: Vec2;
}

export interface Obstacle {
  readonly target: GapTarget;
  readonly edges: readonly FacingEdge[];
  /** Výškový rozsah; null = platí v každé výšce (stěna, plocha, kus na téže ploše). */
  readonly z: readonly [number, number] | null;
}

/** Hrany obrysu s normálou ven; `inside` = hmota je kolem obrysu (hrany plochy, na které kus leží). */
export function facingEdges(ring: readonly Vec2[], inside = false): FacingEdge[] {
  const next = (i: number) => ring[(i + 1) % ring.length] as Vec2;
  const area = ring.reduce((s, p, i) => s + p.x * next(i).y - next(i).x * p.y, 0);
  const sign = (area >= 0 ? 1 : -1) * (inside ? -1 : 1);
  return ring.flatMap((a, i) => {
    const b = next(i);
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l < 1e-6) return [];
    return [{ a, b, n: { x: (sign * (b.y - a.y)) / l, y: (sign * (a.x - b.x)) / l } }];
  });
}

const furniture = (id: Id, p: PiecePart): Obstacle => ({
  target: { kind: 'furniture', id },
  edges: facingEdges(p.outline),
  z: [p.z0, p.z1],
});

const hostId = (h: FaceHost): Id => ('worktop' in h ? h.worktop : h.board[0]);

/** Hrany plochy: vodorovná = celý obrys, svislý líc dílce = jen jeho dva konce. */
function hostEdges(m: Model, mount: FaceMount): FacingEdge[] {
  if (mount.side === 'side') {
    const f = 'board' in mount.host ? sideFrame(m, mount.host.board[0], mount.host.board[1]) : null;
    if (!f) return [];
    const end = (u: number, s: number): FacingEdge => ({
      a: toPlan(f, u, -1e4),
      b: toPlan(f, u, 1e4),
      n: { x: f.ex.x * s, y: f.ex.y * s },
    });
    return [end(0, 1), end(f.length, -1)];
  }
  const f = faceFrame(m, mount.host, mount.side);
  return f
    ? f.rings.flatMap((r) =>
        facingEdges(
          r.map((p) => toPlan(f, p.x, p.y)),
          true,
        ),
      )
    : [];
}

const sameFace = (a: FaceMount, b: FaceMount) =>
  a.side === b.side &&
  hostId(a.host) === hostId(b.host) &&
  ('board' in a.host ? a.host.board[1] : '') === ('board' in b.host ? b.host.board[1] : '');

function onFace(m: Model, mount: FaceMount, own: ReadonlySet<Id>): Obstacle[] {
  const beside = Object.values(m.items ?? {}).flatMap((it) => {
    const f = faceOf(it);
    return f && !own.has(it.id) && sameFace(f, mount)
      ? [{ ...furniture(it.id, itemPart(m, it)), z: null }]
      : [];
  });
  return [
    { target: { kind: 'host', id: hostId(mount.host) }, edges: hostEdges(m, mount), z: null },
    ...beside,
  ];
}

/** Překážky kolem kusu (na jeho poloze nezávisí, jen na podlaží, uložení a na tom, co jde s ním). */
export function pieceObstacles(m: Model, p: Pick<DimPiece, 'storeyId' | 'own' | 'mount'>): Obstacle[] {
  if (p.mount) return onFace(m, p.mount, p.own);
  const here = (x: { id: Id; storeyId: Id; variant: { kind: string } }) =>
    x.storeyId === p.storeyId && x.variant.kind === 'main' && !p.own.has(x.id);
  return [
    ...allWalls(m)
      .filter((w) => w.storeyId === p.storeyId)
      .map((w): Obstacle => ({
        target: { kind: 'wall', id: w.id },
        edges: facingEdges(wallFootprint(m, w)),
        z: null,
      })),
    ...Object.values(m.cabinets ?? {})
      .filter((c) => here(c) && c.boards.length)
      .map((c) => furniture(c.id, cabinetPart(m, c))),
    ...Object.values(m.items ?? {})
      .filter((it) => here(it) && !it.mount)
      .map((it) => furniture(it.id, itemPart(m, it))),
    ...allWorktops(m)
      .filter(here)
      .flatMap((w) => worktopParts(m, w).map((q) => furniture(w.id, q))),
  ];
}
