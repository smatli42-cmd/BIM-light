// Kování ve 3D náhledu Editoru typů: tytéž tvary a místa jako ve 3D okně (jádro window/hardware-solids.ts), jen na
// křídle náhledu. Oblý kus se kreslí plochami bez čar, obrys dostane tam, kde se plocha odvrací od pozorovatele.
import {
  hardwarePieces,
  meshEdges,
  piecePlacement,
  roofHardwarePieces,
  triangleNormals,
  type HardwarePiece,
  type WindowType,
} from '@bim-light/core';
import { cross, dot, type Face, type P3, type Plane3, type Solid } from '../field-picture/solids.ts';
import { isSolid, picParts, type PicPanel } from './parts.ts';

const SASH_BACK = 18;

function pieceSolid(k: HardwarePiece, pl: Plane3, view: P3): Solid {
  const n = cross(pl.u, pl.v);
  const at = (i: 0 | 1 | 2) => (x: number, v: number, z: number) =>
    pl.o[i] + pl.u[i] * x + pl.v[i] * z + n[i] * v;
  const place = piecePlacement(k, (x, v, z) => [at(0)(x, v, z), at(1)(x, v, z), at(2)(x, v, z)]);
  const pts = k.mesh.points.map(place.point);
  const p3 = (i: number): P3 => {
    const q = pts[i] as (typeof pts)[number];
    return [q.x, q.y, q.z];
  };
  const { triangles } = k.mesh;
  const normals = triangleNormals(pts, triangles).map((q): P3 => [q.x, q.y, q.z]);
  const seen = normals.map((q) => dot(q, view) > 1e-6);
  const lines = normals.map((): (readonly [P3, P3])[] => []);
  for (const e of meshEdges(triangles, pts.length))
    if (seen[e.left] !== seen[e.right]) lines[seen[e.left] ? e.left : e.right]?.push([p3(e.a), p3(e.b)]);
  const faces = normals.map((q, i): Face => {
    const f = [0, 1, 2].map((j) => p3(triangles[3 * i + j] as number));
    return { pts: f, n: q, lines: lines[i] ?? [] };
  });
  // Kus není konvexní (zahnutá páčka): plochy jdou odzadu dopředu.
  const depth = (f: Face) => f.pts.reduce((s, p) => s + dot(p, view), 0);
  return { faces: faces.sort((a, b) => depth(a) - depth(b)), g: 'k', k: 'handle hh' };
}

/** Tělesa kování typu; `frame` = líce rámu v náhledu, `view` = směr k pozorovateli. */
export function handleSolids(t: WindowType, pl: Plane3, frame: readonly [number, number], view: P3): Solid[] {
  const panels = picParts(t).panels.map((q) => ({
    ...q,
    polygon: q.outline.map(([x, y]) => ({ x, y })),
  }));
  const faces = (q: PicPanel) =>
    isSolid(q)
      ? { inner: frame[1], outer: frame[1] - t.door.leaf }
      : { inner: frame[1] - SASH_BACK, outer: frame[0] + t.frame.depth * 0.22 };
  const list = t.roof
    ? panels.flatMap((q) => roofHardwarePieces(t, q, false, frame[1] - SASH_BACK))
    : hardwarePieces(t, panels, false, (q) => faces(q as (typeof panels)[number]));
  return list.map((k) => pieceSolid(k, pl, view));
}
