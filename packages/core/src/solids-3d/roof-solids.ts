// 3D tělesa střechy (rozhodnutí 11, S1) spočítaná jádrem (roof/solids.ts): každá rovina × vrstva skladby
// je obecné těleso (trojúhelníky) v barvě svého materiálu; hrany = obrys každé roviny (horní a spodní líc
// skladby a svislé spoje v rozích). Řez a ořezový kvádr ořízne trojúhelníky i hrany (clip-mesh.ts).
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { type EdgeProfileSolid, roofEdgeSolids } from '../roof-edge/profiles.ts';
import { overhangClips } from '../roof-overhang/clips.ts';
import { roofSoffits } from '../roof-overhang/soffit.ts';
import { roofHoleRims } from '../roof/hole-rims.ts';
import { roofGeometry } from '../roof/planes.ts';
import { roofLayers } from '../roof/queries.ts';
import { roofSolids, roofSolidsCut, solidTriangles } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { materialOpacity, type Solid } from './solids.ts';

const FALLBACK_COLOR = '#c8c8c8';
const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

/**
 * Hrany obrysu roviny: horní líc, spodní líc a spojnice rohů. Spodní líc zúžený napojeným stropem (slab-roof)
 * může mít jiný počet vrcholů – pak jen oba obrysy bez spojnic.
 */
function planeEdges(bottom: readonly Vec3[], top: readonly Vec3[]): number[] {
  const out: number[] = [];
  const same = bottom.length === top.length;
  const ring = (pts: readonly Vec3[]) => pts.flatMap((p, k) => flat([p, pts[(k + 1) % pts.length] as Vec3]));
  out.push(...ring(bottom), ...ring(top));
  if (same) bottom.forEach((p, k) => out.push(...flat([p, top[k] as Vec3])));
  return out;
}

/** Hrany okraje otvoru ve střeše: obrys na horním a spodním líci a svislé hrany v rozích. */
function holeEdges(model: Model, roof: Roof): number[] {
  return roofHoleRims(model, roof).flatMap((r) => planeEdges(r.bottom, r.top));
}

const ringEdges = (pts: readonly Vec3[]) =>
  pts.flatMap((p, k) => flat([p, pts[(k + 1) % pts.length] as Vec3]));

/** Hrany čelního prkna a žlabu (STAV-strechy P3): obrys čel a podélné hrany v rozích (u žlabu okraje). */
function profileEdges(s: EdgeProfileSolid): number[] {
  const n = s.bottom.length;
  if (n <= 8) return planeEdges(s.bottom, s.top);
  const along = [0, n / 2 - 1, n / 2, n - 1].flatMap((k) => flat([s.bottom[k] as Vec3, s.top[k] as Vec3]));
  return [...ringEdges(s.bottom), ...ringEdges(s.top), ...along];
}

export function roofSolids3d(model: Model, roof: Roof): Solid[] {
  // Hrany z celých rovin (otvor je uvnitř roviny), tělesa z kusů bez otvorů (vikýř, komín). Přesah jen
  // z části skladby (roof-overhang/): spodní líc je oříznutý v líci zdi, podbití má vlastní obrys.
  const whole = roofSolids(model, roof);
  const cut = roofSolidsCut(model, roof);
  const soffits = roofSoffits(model, roof);
  const profiles = roofEdgeSolids(model, roof);
  const last = Math.max(0, ...whole.map((p) => p.layer));
  const trimmed = overhangClips(model, roof, roofGeometry(model, roof), roofLayers(model, roof)).length > 0;
  const edges = trimmed
    ? [
        ...whole.filter((p) => p.layer === last).flatMap((p) => ringEdges(p.top)),
        ...cut.filter((p) => p.layer === 0).flatMap((p) => ringEdges(p.bottom)),
        ...soffits.flatMap((p) => ringEdges(p.bottom)),
        ...holeEdges(model, roof),
        ...profiles.flatMap(profileEdges),
      ]
    : [
        ...whole
          .filter((p) => p.layer === 0)
          .flatMap((p) => {
            const top = whole.find((q) => q.plane === p.plane && q.layer === last);
            return top ? planeEdges(p.bottom, top.top) : [];
          }),
        ...holeEdges(model, roof),
        ...profiles.flatMap(profileEdges),
      ];
  return [...cut, ...soffits, ...profiles].map((p, i) => {
    const mat = model.materials[p.materialId];
    return {
      elementId: roof.id,
      materialId: p.materialId,
      color: mat?.color ?? FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [],
      mesh: solidTriangles(p).flatMap(flat),
      // Hrany jen jednou za střechu (u prvního tělesa): spodní líc skladby → horní líc.
      ...(i === 0 && edges.length && { edges }),
    };
  });
}
