// Barva plochy ve 3D podle povrchu (navrh-povrchove-srafy Rozhodl Code 23; pokyn uživatele 2026-12-12 přes
// koordinátora, jako Revit Paint a Archicad Surface Painter): přetřený povrch, jinak výchozí povrch
// materiálu, jinak barva materiálu. Těleso vrstvy bere barvu výchozího povrchu materiálu; přetřená plocha
// prvku (líc, horní líc, rovina střechy) barvu svého povrchu.
import type { Vec3 } from '../covering/frame.ts';
import { findAppearance } from '../appearance/project.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Face3, Plane3 } from './mesh.ts';
import { drawnFaces } from './ring-faces.ts';

/** Barva výchozího povrchu materiálu, nebo null (materiál bez povrchu, povrch neexistuje). */
export function materialAppearanceColor(model: Model, materialId: Id | null): string | null {
  const look = materialId ? model.materials[materialId]?.appearanceId : null;
  return (look && findAppearance(model.display, look)?.color) || null;
}

const dot3 = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const sameNormal = (a: Vec3, b: Vec3) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < 3e-3;

/**
 * Barvy přetřených ploch prvku na tělesech jednoho materiálu vrstvy: rovina → barva přetřeného povrchu,
 * nebo null (rovina není přetřená plocha). Celé null = prvek nemá s tímto materiálem žádné přetření.
 */
export function paintedFaceColors3d(
  model: Model,
  elementId: Id,
  materialId: Id | null,
): ((plane: Plane3) => string | null) | null {
  const el = model.elements[elementId];
  if (!el || !Object.values(el.surfaces ?? {}).some((s) => s.appearanceId)) return null;
  const faces = drawnFaces(model, el).filter((f) => f.painted && f.layerMaterialId === materialId);
  if (!faces.length) return null;
  return (plane) => {
    const f = faces.find((x) => sameNormal(x.n, plane.n) && Math.abs(dot3(x.n, x.origin) - plane.d) < 1);
    return (f?.appearanceId && findAppearance(model.display, f.appearanceId)?.color) || null;
  };
}

/** Rovina plochy tělesa (Newellova normála obrysu), nebo null (plocha bez obsahu). */
export function planeOfFace(f: Face3): Plane3 | null {
  let [x, y, z] = [0, 0, 0];
  f.outer.forEach((a, i) => {
    const b = f.outer[(i + 1) % f.outer.length] as Vec3;
    x += (a.y - b.y) * (a.z + b.z);
    y += (a.z - b.z) * (a.x + b.x);
    z += (a.x - b.x) * (a.y + b.y);
  });
  const l = Math.hypot(x, y, z);
  const p = f.outer[0];
  if (l < 1e-6 || !p) return null;
  const n = { x: x / l, y: y / l, z: z / l };
  return { n, d: dot3(n, p) };
}
