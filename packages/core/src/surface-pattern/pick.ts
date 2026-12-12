// Plocha prvku pod bodem zásahu (navrh-povrchove-srafy 4.7; přetažení povrchu do 3D, pokyn uživatele
// 2026-12-11): bod (mm, z nad ±0,000) a normála zásahu → plocha s klíčem (líc stěny, horní líc desky, rovina
// střechy). Normála odliší ostění, čela a horní hranu stěny od líce; vzdálenost od roviny a obdélník oblasti
// (u, v) s tolerancí odliší sousední roviny střechy.
import type { Vec3 } from '../covering/frame.ts';
import type { Element, Model } from '../model/types.ts';
import { elementFaces, type ElementFace } from './faces.ts';

/** Bod nejdál od roviny plochy (mm) a nejmenší shoda normál (cos), aby zásah patřil ploše. */
const PLANE_TOLERANCE = 15;
const NORMAL_MATCH = 0.9;

const dot3 = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const sub3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

/** Leží bod (u, v) v obdélníku oblasti plochy (s tolerancí)? */
function inRegion(f: ElementFace, u: number, v: number): boolean {
  const pts = f.region.flatMap((r) => r.outer);
  if (!pts.length) return false;
  const t = PLANE_TOLERANCE;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return (
    u >= Math.min(...xs) - t &&
    u <= Math.max(...xs) + t &&
    v >= Math.min(...ys) - t &&
    v <= Math.max(...ys) + t
  );
}

/**
 * Plocha prvku pod bodem `p` se zásahem z normály `normal` (null = jen podle vzdálenosti), nebo null.
 * `faces` = už spočítané plochy prvku (mezipaměť při tažení myší).
 */
export function elementFaceAt(
  model: Model,
  el: Element,
  p: Vec3,
  normal: Vec3 | null,
  faces: readonly ElementFace[] = elementFaces(model, el),
): ElementFace | null {
  let best: { face: ElementFace; d: number } | null = null;
  for (const face of faces) {
    if (normal && dot3(normal, face.n) < NORMAL_MATCH) continue;
    const rel = sub3(p, face.origin);
    const d = Math.abs(dot3(rel, face.n));
    if (d > PLANE_TOLERANCE || !inRegion(face, dot3(rel, face.eu), dot3(rel, face.ev))) continue;
    if (!best || d < best.d) best = { face, d };
  }
  return best?.face ?? null;
}
