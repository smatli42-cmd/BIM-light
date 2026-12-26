// Tělesa ohýbaných desek a lamelových obkladů (atyp A3d, navrh-atyp-a3d kap. 3): pás mezi líci rozložený
// na tětivy po 3° (jako lišta A3b), každá tětiva = konvexní čtyřúhelník vytažený do výšky; lamela = konvexní
// kusy průřezu profilu × délka lamely; podklad = pás jako deska. Klíče `bent:<id>:<kus>`, `slat:<id>:<i>`,
// `slat:<id>:felt` (další tětivy `#2`…). Půdorys z týchž pásů (path-parts-draw.ts).
import type { Vec3 } from '../covering/frame.ts';
import { convexOf, platePieces } from '../cutout/plate.ts';
import { offsetBulgePath, pathPolyline, bulgeSubPath, type BulgePath } from '../geometry/bulge-path.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { prism } from '../stair/prism.ts';
import { bentPath, bentPieces, bentSolidId, faceOffsets } from './bent-board.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { backingBand, slatLayoutOf, slatRings, slatSection, slatSolidId } from './slat-clad.ts';
import { withBulk } from './shape-section.ts';
import type { CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

/** Pás mezi dvěma soustřednými dráhami: čtyřúhelníky po tětivách (body obou drah si odpovídají). */
export function bandQuads(a: BulgePath, b: BulgePath): Vec2[][] {
  const [pa, pb] = [pathPolyline(a), pathPolyline(b)];
  const n = Math.min(pa.length, pb.length);
  return Array.from({ length: Math.max(0, n - 1) }, (_, i) => [
    pa[i] as Vec2,
    pa[i + 1] as Vec2,
    pb[i + 1] as Vec2,
    pb[i] as Vec2,
  ]);
}

/** Obrys pásu v půdorysu (jedna lomená čára tam a zpět). */
export function bandRing(a: BulgePath, b: BulgePath): Vec2[] {
  return [...pathPolyline(a), ...pathPolyline(b).reverse()];
}

/** Líce kusu ohýbané desky (vnější, vnitřní) v lokální soustavě. */
export function bentPieceFaces(c: Cabinet, b: NonNullable<Cabinet['bentBoards']>[number]) {
  const path = bentPath(c, b);
  const off = faceOffsets(b);
  return bentPieces(c, b).map((p) => {
    const sub = bulgeSubPath(path, p.s0, p.s1);
    return { piece: p, outer: offsetBulgePath(sub, off.outer), inner: offsetBulgePath(sub, off.inner) };
  });
}

type ToModel = (q: Vec2, z: number) => Vec3;

function extrude(
  quads: readonly Vec2[][],
  z0: number,
  z1: number,
  to: ToModel,
  key: string,
  materialId: string | null,
): CabinetSolid[] {
  return quads.map((q, k) => ({
    faces: prism(
      q.map((p) => to(p, z0)),
      q.map((p) => to(p, z1)),
    ),
    key: k ? `${key}#${k + 1}` : key,
    boardId: key,
    materialId,
    clipped: false,
  }));
}

/** Tělesa ohýbaných desek a lamelových obkladů skříně. */
export function pathPartSolids(model: Model, c: Cabinet): CabinetSolid[] {
  if (!c.bentBoards?.length && !c.slatClads?.length) return [];
  const f = cabinetFrame(model, c);
  const to: ToModel = (q, z) => ({ ...toPlan(f, q.x, q.y), z: f.z0 + z });
  const bent = (c.bentBoards ?? []).flatMap((b) =>
    bentPieceFaces(c, b).flatMap(({ piece, outer, inner }) =>
      extrude(
        bandQuads(outer, inner),
        b.z,
        b.z + b.height,
        to,
        bentSolidId(b.id, piece.index),
        piece.materialId,
      ),
    ),
  );
  return [...bent, ...(c.slatClads ?? []).flatMap((s) => slatSolids(model, c, s, to))];
}

function slatSolids(
  model: Model,
  c: Cabinet,
  s: NonNullable<Cabinet['slatClads']>[number],
  to: ToModel,
): CabinetSolid[] {
  const r = slatLayoutOf(model, c, s);
  const prof = model.profiles[s.profileId];
  if (!r || !prof) return [];
  const sec = slatSection(prof);
  const mat = s.materialId !== undefined ? s.materialId : (c.roles[s.role]?.materialId ?? null);
  const [z0, z1] = [s.z, s.z + s.height];
  const ringsOf = (polys: readonly Vec2[][]) => polys.map((pc) => slatRings(r, pc));
  const solid = ringsOf(convexOf(sec.ring));
  const real = sec.hollow ? ringsOf(platePieces([sec.hollow])) : solid;
  const facesAt = (list: readonly Vec2[][][], i: number) =>
    list.map((rings) => {
      const ring = rings[i] as Vec2[];
      return prism(
        ring.map((p) => to(p, z0)),
        ring.map((p) => to(p, z1)),
      );
    });
  const slats = r.positions.flatMap((_, i) => {
    const key = slatSolidId(s.id, i + 1);
    const own = facesAt(real, i).map((faces, k) => ({
      ...{ faces, key: k ? `${key}#${k + 1}` : key, boardId: key, materialId: mat, clipped: false },
    }));
    return sec.hollow ? withBulk(own, facesAt(solid, i)) : own;
  });
  const band = backingBand(r, s);
  const felt = band
    ? extrude(bandQuads(band.a, band.b), z0, z1, to, slatSolidId(s.id, 'felt'), s.backing?.materialId ?? null)
    : [];
  return [...felt, ...slats];
}
