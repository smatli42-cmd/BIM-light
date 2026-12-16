// 3D tělesa skříně: každý dílec = kvádr (konvexní hranol) v souřadnicích modelu, s materiálem dílce,
// oříznutý šikminou (spodní líc střechy nebo ruční rovina, slope.ts; kvádr se může rozpadnout na víc
// konvexních kusů). Zaklopená šikmina přidá šikmý dílec zaklopení (cover.ts), ostatní dílce končí pod ním,
// dvířka před korpusem až na šikmině. Klíč tělesa = id dílce, další kusy `:2`, `:3`; zaklopení `cover:1`…
// (3D okno, později export glTF s označením dílců, kap. 3c).
import { boardCutoutFaces } from './board-cutouts.ts';
import { isShapedBoard } from './board-outline.ts';
import { profilePartSolids } from './profile-part-solids.ts';
import { pathPartSolids } from './path-parts-solids.ts';
import { isFront } from './roles.ts';
import type { Model } from '../model/types.ts';
import type { StairSolid } from '../stair/solids.ts';
import type { RoofFace } from '../wall-roof/underside.ts';
import { clipBoxByRoof } from './clip.ts';
import { coverPieces, type CoverPiece } from './cover.ts';
import { cabinetHandles } from './handles.ts';
import { cabinetRails } from './rails.ts';
import { boardBox, boxOutline, cabinetFrame, type CabinetFrame } from './frame.ts';
import { FITTING_PREFIX, fittingItems } from './fittings.ts';
import { glazedPieces, glazingOf, type CabinetGlazing } from './glazing.ts';
import { boardMaterialId } from './materials.ts';
import { lowered, slopeFaces, slopeOf } from './slope.ts';
import type { Board, Cabinet } from './types.ts';
import { solidEdges } from '../stair/solid-edges.ts';

export interface CabinetSolid extends StairSolid {
  readonly materialId: string | null;
  /** Dílec, ze kterého těleso je; zaklopení `cover`. */
  readonly boardId: string;
  /** Dílec je seříznutý šikminou. */
  readonly clipped: boolean;
}

/** Tělesa jednoho dílce pod plochami `roof` (šikmina). Celý nad šikminou = []. */
export function boardSolids(
  model: Model,
  c: Cabinet,
  b: Board,
  roof: readonly RoofFace[] = [],
): CabinetSolid[] {
  const f = cabinetFrame(model, c);
  const k = boardBox(b);
  const z0 = f.z0 + k.z;
  const glazing = glazingOf(c, b);
  if (glazing) return glazedSolids(f, c, b, glazing, roof);
  const r = clipBoxByRoof(boxOutline(f, k), z0, z0 + k.dz, roof);
  const materialId = boardMaterialId(c, b);
  if (b.cutouts?.length || isShapedBoard(b))
    return boardCutoutFaces(f, b, model).map((faces, i) => ({
      faces,
      key: i ? `board:${b.id}:${i + 1}` : `board:${b.id}`,
      boardId: b.id,
      materialId,
      clipped: false,
    }));
  return r.pieces.map((faces, i) => ({
    faces,
    key: i ? `board:${b.id}:${i + 1}` : `board:${b.id}`,
    boardId: b.id,
    materialId,
    clipped: r.cut,
  }));
}

/** Prosklená dvířka (E4c): vlysy v materiálu dvířek a sklo v ose materiálem skla; klíče `board:<id>`, `:2`… */
function glazedSolids(
  f: CabinetFrame,
  c: Cabinet,
  b: Board,
  g: CabinetGlazing,
  roof: readonly RoofFace[],
): CabinetSolid[] {
  const own = boardMaterialId(c, b);
  const glass = g.materialId ?? c.roles.glass?.materialId ?? null;
  let n = 0;
  return glazedPieces(b, g).flatMap(({ part, box }) => {
    const z0 = f.z0 + box.z;
    const r = clipBoxByRoof(boxOutline(f, box), z0, z0 + box.dz, roof);
    return r.pieces.map((faces) => ({
      faces,
      key: n++ ? `board:${b.id}:${n}` : `board:${b.id}`,
      boardId: b.id,
      materialId: part === 'glass' ? glass : own,
      clipped: r.cut,
    }));
  });
}

/** Dílec s kladnými rozměry (jen ten má těleso). */
export const hasVolume = (b: Board) => b.length > 0 && b.width > 0 && b.thickness > 0;

/** Šikmina skříně: plochy šikminy, kusy zaklopení a plochy, pod kterými končí dílce korpusu. */
export interface CabinetCut {
  readonly faces: RoofFace[];
  readonly cover: CoverPiece[];
  readonly bodyFaces: RoofFace[];
}

/** Šikmina skříní podle modelu (model se nemění – výpočet pod střechou jen jednou na verzi modelu). */
const cutCache = new WeakMap<Model, Map<string, CabinetCut>>();

export function cabinetCut(model: Model, c: Cabinet, roof?: readonly RoofFace[]): CabinetCut {
  if (roof || model.cabinets?.[c.id] !== c) return computeCut(model, c, roof);
  let byId = cutCache.get(model);
  if (!byId) cutCache.set(model, (byId = new Map()));
  const hit = byId.get(c.id);
  if (hit) return hit;
  const cut = computeCut(model, c);
  byId.set(c.id, cut);
  return cut;
}

function computeCut(model: Model, c: Cabinet, roof?: readonly RoofFace[]): CabinetCut {
  const faces = slopeFaces(model, c, roof);
  const t = c.roles.cover?.thickness ?? 18;
  const cover = slopeOf(c).cover ? coverPieces(cabinetFrame(model, c), c, faces, t) : [];
  return { faces, cover, bodyFaces: cover.length ? faces.map((x) => lowered(x, t)) : faces };
}

/** Tělesa všech dílců skříně (dílec s nulovým rozměrem nebo celý nad šikminou vynechá) a zaklopení. */
/** Tělesa skříní podle verze modelu (řez, pohled, seznam dílců a 3D je čtou opakovaně). */
const solidCache = new WeakMap<Model, Map<string, CabinetSolid[]>>();

export function cabinetSolids(model: Model, c: Cabinet, cut?: CabinetCut): CabinetSolid[] {
  if (cut || model.cabinets?.[c.id] !== c) return computeSolids(model, c, cut ?? cabinetCut(model, c));
  let byId = solidCache.get(model);
  if (!byId) solidCache.set(model, (byId = new Map()));
  const hit = byId.get(c.id);
  if (hit) return hit;
  const out = computeSolids(model, c, cabinetCut(model, c));
  byId.set(c.id, out);
  return out;
}

function computeSolids(model: Model, c: Cabinet, cut: CabinetCut): CabinetSolid[] {
  const boards = c.boards
    .filter(hasVolume)
    .flatMap((b) => boardSolids(model, c, b, isFront(b) ? cut.faces : cut.bodyFaces));
  const materialId = c.roles.cover?.materialId ?? null;
  const cover = cut.cover.map((p, i) => ({
    faces: p.faces,
    key: `cover:${i + 1}`,
    boardId: 'cover',
    materialId,
    clipped: true,
  }));
  return [
    ...boards,
    ...cover,
    ...handleSolids(model, c, cut),
    ...profilePartSolids(model, c),
    ...pathPartSolids(model, c),
  ];
}

/** Tělesa kování: úchytky `handle:<čelo>`, šatní tyče `rail:<přihrádka>:<tyč>` (materiál zatím bez – šedá). */
function handleSolids(model: Model, c: Cabinet, cut: CabinetCut): CabinetSolid[] {
  const f = cabinetFrame(model, c);
  const items = [
    ...cabinetHandles(c).map((h) => ({ id: `handle:${h.frontId}`, box: h.box })),
    ...cabinetRails(c).map((r) => ({ id: r.id, box: r.box })),
    // Kování na dílcích (E4b): každý kvádr položky zvlášť, klíč `fit:<id>:<položka>` (výběr v editoru).
    ...fittingItems(c).flatMap((it) =>
      it.boxes.map((box, j) => ({
        id: `${FITTING_PREFIX}${it.fittingId}:${it.index}${j ? `.${j}` : ''}`,
        box,
      })),
    ),
  ];
  return items.flatMap((h) => {
    if (!h.box) return [];
    const z0 = f.z0 + h.box.z;
    const r = clipBoxByRoof(boxOutline(f, h.box), z0, z0 + h.box.dz, cut.faces);
    const id = h.id;
    return r.pieces.map((faces, i) => ({
      faces,
      key: i ? `${id}:${i + 1}` : id,
      boardId: id,
      materialId: null,
      clipped: r.cut,
    }));
  });
}

/** Hrany 3D po dílcích: kusy jednoho dílce (výřez, šikmina) spolu, takže švy mezi nimi nejsou vidět,
 * spáry mezi dílci ano. */
export function cabinetEdges(list: readonly CabinetSolid[]): number[] {
  const byBoard = new Map<string, CabinetSolid[]>();
  for (const x of list) byBoard.set(x.boardId, [...(byBoard.get(x.boardId) ?? []), x]);
  return [...byBoard.values()].flatMap((g) => solidEdges(g));
}
