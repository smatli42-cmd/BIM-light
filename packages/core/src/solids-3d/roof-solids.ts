// 3D tělesa střechy (rozhodnutí 11, S1) spočítaná jádrem (roof/solids.ts): každá rovina × vrstva skladby
// je obecné těleso (trojúhelníky) v barvě svého materiálu; hrany = obrys každé roviny (horní a spodní líc
// skladby a svislé spoje v rozích). Řez a ořezový kvádr ořízne trojúhelníky i hrany (clip-mesh.ts).
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { type EdgeProfileSolid, roofEdgeSolids } from '../roof-edge/profiles.ts';
import { overhangClips } from '../roof-overhang/clips.ts';
import { roofSoffits } from '../roof-overhang/soffit.ts';
import { planesCrossedByHole, roofHoleRims } from '../roof/hole-rims.ts';
import { roofHoles } from '../roof/holes.ts';
import { roofGeometry } from '../roof/planes.ts';
import { overlapPlanes } from '../roof/overlap-cut.ts';
import { roofLayers } from '../roof/queries.ts';
import { roofSolids, roofSolidsCut, solidTriangles, type RoofSolid } from '../roof/solids.ts';
import { triangulate } from '../roof/triangulate.ts';
import type { Roof } from '../roof/types.ts';
import { signedArea } from '../slab/geometry.ts';
import { solidEdges } from '../stair/solid-edges.ts';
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

/** Hrany okraje otvoru ve střeše: obrys na horním a spodním líci a svislé hrany v rozích; v rovinách `skip` ne. */
function holeEdges(model: Model, roof: Roof, skip: ReadonlySet<number>): number[] {
  const rims = roofHoleRims(model, roof).filter((r) => r.plane === undefined || !skip.has(r.plane));
  return rims.flatMap((r) => planeEdges(r.bottom, r.top));
}

const ringEdges = (pts: readonly Vec3[]) =>
  pts.flatMap((p, k) => flat([p, pts[(k + 1) % pts.length] as Vec3]));

const isConvex = (ps: readonly Vec3[]) =>
  ps.every((b, i) => {
    const [a, c] = [ps.at(i - 1), ps[(i + 1) % ps.length]] as [Vec3, Vec3];
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) > -1;
  });

/** Hrany roviny z oříznutých kusů: jen kde se jejich povrch láme, dělení na kusy se nekreslí. */
const cutEdges = (list: readonly RoofSolid[]) =>
  solidEdges(
    list.flatMap((s) => {
      if (s.bottom.length !== s.top.length) return [{ faces: solidTriangles(s) }];
      // Celý konvexní kus: jeho boky jsou rovinné. U trojúhelníků by se úhlopříčka mezi pokosem a svislou hranou zkroutila.
      const parts = isConvex(s.top) && isConvex(s.bottom) ? [s.top.map((_, i) => i)] : triangulate(s.top);
      return parts.flatMap((t) => {
        const [b, u] = [t.map((k) => s.bottom[k] as Vec3), t.map((k) => s.top[k] as Vec3)];
        // Tři body na jedné přímce (dělení v líci štítu) těleso netvoří.
        if (Math.abs(signedArea(u)) < 1) return [];
        const sides = b.map((p, i) => [p, b[(i + 1) % t.length], u[(i + 1) % t.length], u[i]] as Vec3[]);
        return [{ faces: [[...b].reverse(), u, ...sides] }];
      });
    }),
  );

/** Roviny s vrstvou z více těles. */
const splitPlanes = (whole: readonly RoofSolid[]) =>
  whole
    .filter((p, i) => whole.findIndex((q) => q.plane === p.plane && q.layer === p.layer) !== i)
    .map((p) => p.plane);

/** Hrany čelního prkna a žlabu (STAV-strechy P3): obrys čel a podélné hrany v rozích (u žlabu okraje). */
function profileEdges(s: EdgeProfileSolid): number[] {
  const n = s.bottom.length;
  const [seamA, seamB] = s.seams ?? [false, false];
  const rings = [...(seamA ? [] : ringEdges(s.bottom)), ...(seamB ? [] : ringEdges(s.top))];
  if (n <= 8) return [...rings, ...s.bottom.flatMap((p, k) => flat([p, s.top[k] as Vec3]))];
  const along = [0, n / 2 - 1, n / 2, n - 1].flatMap((k) => flat([s.bottom[k] as Vec3, s.top[k] as Vec3]));
  return [...rings, ...along];
}

export function roofSolids3d(model: Model, roof: Roof): Solid[] {
  // Hrany z celých rovin (otvor je uvnitř roviny), tělesa z kusů bez otvorů (vikýř, komín). Přesah jen
  // z části skladby (roof-overhang/): spodní líc je oříznutý v líci zdi, podbití má vlastní obrys.
  const whole = roofSolids(model, roof);
  const cut = roofSolidsCut(model, roof);
  const soffits = roofSoffits(model, roof);
  const profiles = roofEdgeSolids(model, roof);
  const last = Math.max(0, ...whole.map((p) => p.layer));
  const geo = roofGeometry(model, roof);
  // Rovina s přesahem oříznutým o nižší krytinu (roof/overlap-cut.ts) a rovina, kterou jen zčásti ořezává napojený
  // strop (slab-roof/roof-clip.ts), má hrany podle oříznutých těles; stejně rovina s výřezem až za okap nebo hřeben.
  const crossed = planesCrossedByHole(whole, roofHoles(model, roof.id));
  const lifted = new Set([...overlapPlanes(geo, whole), ...splitPlanes(whole), ...crossed]);
  const plain = whole.filter((p) => !lifted.has(p.plane));
  const trimmed = overhangClips(model, roof, geo, roofLayers(model, roof)).length > 0;
  const edges = trimmed
    ? [
        ...plain.filter((p) => p.layer === last).flatMap((p) => ringEdges(p.top)),
        ...cut.filter((p) => p.layer === 0 && !lifted.has(p.plane)).flatMap((p) => ringEdges(p.bottom)),
        ...soffits.filter((p) => !lifted.has(p.plane)).flatMap((p) => ringEdges(p.bottom)),
        ...cutEdges(soffits.filter((p) => lifted.has(p.plane))),
        ...holeEdges(model, roof, lifted),
        ...profiles.flatMap(profileEdges),
      ]
    : [
        ...plain
          .filter((p) => p.layer === 0)
          .flatMap((p) => {
            const top = whole.find((q) => q.plane === p.plane && q.layer === last);
            return top ? planeEdges(p.bottom, top.top) : [];
          }),
        ...holeEdges(model, roof, lifted),
        ...profiles.flatMap(profileEdges),
      ];
  if (lifted.size) edges.push(...cutEdges(cut.filter((p) => lifted.has(p.plane))));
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
