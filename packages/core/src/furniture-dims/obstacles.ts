// K čemu se u nábytku měří: líce stěn podlaží a sousední nábytek; kus uložený na ploše má místo toho hrany té
// plochy a kusy, které na ní leží. Dveřní křídla, značky ani kóty mezi překážky nepatří. Seznam nezávisí na
// poloze kusu, při tažení se proto počítá jen jednou.
import { toPlan } from '../cabinet/frame.ts';
import type { Id } from '../ids/index.ts';
import { faceFrame } from '../item/face-frame.ts';
import { faceOf, hostKey, isUpright, type FaceHost, type FaceMount } from '../item/mount-types.ts';
import { sideFrame } from '../item/side-face.ts';
import type { Model } from '../model/types.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { allWalls } from '../wall/queries.ts';
import { cabinetPart, itemPart, worktopParts } from './piece.ts';
import { facingEdges } from '../temp-dims/edges.ts';
import { pieceGaps } from '../temp-dims/gaps.ts';
import type { DimPiece, FacingEdge, Obstacle, PieceGap, PiecePart } from '../temp-dims/types.ts';

const furniture = (id: Id, p: PiecePart): Obstacle => ({
  target: { kind: 'furniture', id },
  edges: facingEdges(p.outline),
  z: [p.z0, p.z1],
});

const hostId = (h: FaceHost): Id =>
  'worktop' in h ? h.worktop : 'board' in h ? h.board[0] : 'behind' in h ? h.behind : h.wall;

/** Hrany plochy: vodorovná = celý obrys, svislý líc dílce = jen jeho dva konce. */
function hostEdges(m: Model, mount: FaceMount): FacingEdge[] {
  if (isUpright(mount.side)) {
    const f = sideFrame(m, mount.host, mount.side, mount.u);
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

const sameFace = (a: FaceMount, b: FaceMount) => a.side === b.side && hostKey(a.host) === hostKey(b.host);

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

/** Nábytek z `parts` na podlaží kusu, který s ním nejde. */
function furnitureObstacles(
  m: Model,
  p: Pick<DimPiece, 'storeyId' | 'own'>,
  parts: Pick<Model, 'cabinets' | 'items' | 'worktops'>,
): Obstacle[] {
  const here = (x: { id: Id; storeyId: Id; variant: { kind: string } }) =>
    x.storeyId === p.storeyId && x.variant.kind === 'main' && !p.own.has(x.id);
  return [
    ...Object.values(parts.cabinets ?? {})
      .filter((c) => here(c) && c.boards.length)
      .map((c) => furniture(c.id, cabinetPart(m, c))),
    ...Object.values(parts.items ?? {})
      .filter((it) => here(it) && !it.mount)
      .map((it) => furniture(it.id, itemPart(m, it))),
    ...Object.values(parts.worktops ?? {})
      .filter(here)
      .flatMap((w) => worktopParts(m, w).map((q) => furniture(w.id, q))),
  ];
}

/** Překážky kolem kusu (na jeho poloze nezávisí, jen na podlaží, uložení a na tom, co jde s ním). */
export function pieceObstacles(m: Model, p: Pick<DimPiece, 'storeyId' | 'own' | 'mount'>): Obstacle[] {
  if (p.mount) return onFace(m, p.mount, p.own);
  return [
    ...allWalls(m)
      .filter((w) => w.storeyId === p.storeyId)
      .map((w): Obstacle => ({
        target: { kind: 'wall', id: w.id },
        edges: facingEdges(wallFootprint(m, w)),
        z: null,
      })),
    ...furnitureObstacles(m, p, m),
  ];
}

/**
 * Překážky v náhledu tažení: okolí `list` z modelu `was`, jen kusy, které náhled `m` posunul nebo přestavěl
 * (společný bok nebo záda jdou s kusem sestavy), se vezmou z náhledu.
 */
export function previewObstacles(
  was: Model,
  m: Model,
  p: Pick<DimPiece, 'storeyId' | 'own' | 'mount'>,
  list: readonly Obstacle[],
): readonly Obstacle[] {
  if (p.mount || was === m) return list;
  const record = (x: Model, id: Id) => x.cabinets?.[id] ?? x.items?.[id] ?? x.worktops?.[id];
  const ids = [m.cabinets, m.items, m.worktops].flatMap((x) => Object.keys(x ?? {}));
  const moved = new Set(ids.filter((id) => !p.own.has(id) && record(was, id) !== record(m, id)));
  const stale = (o: Obstacle) =>
    o.target.kind === 'furniture' && (moved.has(o.target.id) || !record(m, o.target.id));
  if (!moved.size && !list.some(stale)) return list;
  const pick = <T>(x: Readonly<Record<Id, T>>) =>
    Object.fromEntries(Object.entries(x ?? {}).filter(([id]) => moved.has(id)));
  const parts = { cabinets: pick(m.cabinets), items: pick(m.items), worktops: pick(m.worktops) };
  return [...list.filter((o) => !stale(o)), ...furnitureObstacles(m, p, parts)];
}

/** Dočasné kóty kusu v modelu. */
export const furnitureGaps = (m: Model, p: DimPiece): PieceGap[] => pieceGaps(p, pieceObstacles(m, p));
