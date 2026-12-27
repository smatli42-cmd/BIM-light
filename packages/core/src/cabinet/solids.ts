// 3D tělesa skříně: každý dílec = kvádr (konvexní hranol) v souřadnicích modelu, s materiálem dílce,
// oříznutý šikminou (spodní líc střechy nebo ruční rovina, slope.ts; kvádr se může rozpadnout na víc
// konvexních kusů). Zaklopená šikmina přidá šikmý dílec zaklopení (cover.ts), ostatní dílce končí pod ním,
// dvířka před korpusem až na šikmině. Klíč tělesa = id dílce, další kusy `:2`, `:3`; zaklopení `cover:1`…
// (3D okno, později export glTF s označením dílců, kap. 3c).
import type { Vec3 } from '../covering/frame.ts';
import { boardCutoutFaces } from './board-cutouts.ts';
import { isShapedBoard } from './board-outline.ts';
import { notchParts } from './plinth-cut.ts';
import { profilePartSolids } from './profile-part-solids.ts';
import { pathPartSolids } from './path-parts-solids.ts';
import { isFront } from './roles.ts';
import type { Model } from '../model/types.ts';
import { solidKernelVersion, type Cord, type MeshPlacement, type TriMesh } from '../mesh/index.ts';
import type { StairSolid } from '../stair/solids.ts';
import type { RoofFace } from '../wall-roof/underside.ts';
import { clipBoxByRoof } from './clip.ts';
import { coverPieces, type CoverPiece } from './cover.ts';
import { hardwareSolids } from './hardware-solids.ts';
import { customPartSolids } from './custom-parts.ts';
import { railSolids } from './rail-solids.ts';
import { boardPlanRing } from './draw-shaped.ts';
import { boardBox, boxOutline, cabinetFrame, type CabinetFrame } from './frame.ts';
import { legSolids } from './leg-solids.ts';
import { frontStyleOf, isBuiltFront } from './front-style.ts';
import { styledSolids } from './front-style-solids.ts';
import { boardMaterialId } from './materials.ts';
import { lowered, slopeFaces, slopeOf } from './slope.ts';
import { withDecals, type Decal } from './graphic-decals.ts';
import type { Board, Cabinet } from './types.ts';
import { solidEdges } from '../stair/solid-edges.ts';

export { cabinetTriangles } from './solid-mesh.ts';

export interface CabinetSolid extends StairSolid {
  readonly materialId: string | null;
  /** Dílec, ze kterého těleso je; zaklopení `cover`. */
  readonly boardId: string;
  /** Dílec je seříznutý šikminou. */
  readonly clipped: boolean;
  /** Těleso ze sítě: síť v soustavě kusu (sdílená stejnými kusy) a její umístění; `faces` = trojúhelníky. */
  readonly mesh?: { readonly local: TriMesh; readonly place: MeshPlacement };
  /** Šňůra lemu vlastního dílu: osa a povrch, po kterém vede. */
  readonly cord?: Cord;
  /** Těleso vlastního dílu z 3D šablony (podnož, podpěra police); klíč `<díl>:<těleso>#<kus>`. */
  readonly part?: true;
  /** Kus většího celku s výřezem (výplň dvířek): kusy se stejným klíčem se kreslí jedním obrysem. */
  readonly whole?: string;
  /** Vrstva celá schovaná v potahu (pěna, podklad): řez ji kreslí, pohled ani 3D ne. */
  readonly inside?: true;
  /** V pohledu jen vnější obrys celého kusu, bez mezer mezi díly (hrubá podrobnost kování). */
  readonly outerOnly?: boolean;
  /** Hrany tvaru na líci a zádech čela (profil vlysu), kreslí se v pohledu. */
  readonly creases?: readonly { readonly points: readonly Vec3[]; readonly out: Vec3 }[];
  /** Grafika na desce (potisk, gravura): barevné plošky ve 3D, obrysy na výkrese; tvar desky nemění. */
  readonly decals?: readonly Decal[];
  /**
   * Zjednodušené těleso (obal dílce) místo tohoto kusu: počítá s ním hlídání nárazu a u kování a profilů hrubá
   * podrobnost kresby; null = kus se vynechá.
   */
  readonly bulk?: readonly (readonly Vec3[])[] | null;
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
  const style = frontStyleOf(model, c, b);
  if (style && isBuiltFront(style)) return styledSolids(model, f, c, b, style, roof);
  const r = clipBoxByRoof(boardPlanRing(f, b), z0, z0 + k.dz, roof);
  const materialId = style?.materialId ?? boardMaterialId(c, b);
  const parts = notchParts(b);
  if (parts) return notchedSolids(f, parts, roof, materialId);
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

/** Bok s výřezem pro sokl po kvádrech (plinth-cut.ts); pod šikminou se ořízne každý, dílec je seříznutý jako celek. */
function notchedSolids(
  f: CabinetFrame,
  parts: readonly Board[],
  roof: readonly RoofFace[],
  materialId: string | null,
): CabinetSolid[] {
  const cuts = parts.map((b) => {
    const k = boardBox(b);
    return clipBoxByRoof(boxOutline(f, k), f.z0 + k.z, f.z0 + k.z + k.dz, roof);
  });
  const id = parts[0]?.id ?? '';
  const clipped = cuts.some((r) => r.cut);
  return cuts
    .flatMap((r) => r.pieces)
    .map((faces, i) => ({
      faces,
      key: i ? `board:${id}:${i + 1}` : `board:${id}`,
      boardId: id,
      materialId,
      clipped,
    }));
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
let solidCache = new WeakMap<Model, Map<string, CabinetSolid[]>>();
/** Knihovna odečítání, se kterou jsou tělesa spočítaná (vlastní díl s odečteným tvarem). */
let cachedWith = solidKernelVersion();

export function cabinetSolids(model: Model, c: Cabinet, cut?: CabinetCut): CabinetSolid[] {
  if (cut || model.cabinets?.[c.id] !== c) return computeSolids(model, c, cut ?? cabinetCut(model, c));
  if (cachedWith !== solidKernelVersion()) {
    solidCache = new WeakMap();
    cachedWith = solidKernelVersion();
  }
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
    ...withDecals(model, c, boards),
    ...cover,
    ...hardwareSolids(model, c, cut),
    ...railSolids(model, c, cut.faces),
    ...legSolids(model, c),
    ...profilePartSolids(model, c),
    ...pathPartSolids(model, c),
    ...customPartSolids(model, c),
  ];
}

/** Hrany 3D po dílcích: kusy jednoho dílce (výřez, šikmina) spolu, takže švy mezi nimi nejsou vidět,
 * spáry mezi dílci ano. */
export function cabinetEdges(list: readonly CabinetSolid[]): number[] {
  const byBoard = new Map<string, CabinetSolid[]>();
  for (const x of list) byBoard.set(x.boardId, [...(byBoard.get(x.boardId) ?? []), x]);
  return [...byBoard.values()].flatMap((g) => solidEdges(g));
}
