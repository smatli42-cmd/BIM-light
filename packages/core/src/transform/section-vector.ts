// Posun v okně řezu (pravidla-interakce: přesun a kopie 3): vektor mezi dvěma body výkresu řezu (u, z) leží
// v rovině řezu – vodorovná složka po čáře řezu, svislá = z; kolmo k řezu se nic nehýbe. Oba body se
// převádějí ve stejné hloubce (u zalomeného řezu hloubka úseku základního bodu).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { sectionToModel } from '../beam/section-points.ts';
import type { Section } from '../section/types.ts';
import type { Vec3 } from './types.ts';

const r = (v: number) => Math.round(v * 10) / 10;

export function sectionMoveVector(model: Model, s: Section, from: Vec2, to: Vec2): Vec3 {
  const a = sectionToModel(model, s, from);
  const depth = depthAt(model, s, a, from);
  const b = sectionToModel(model, s, to, depth);
  return { x: r(b.x - a.x), y: r(b.y - a.y), z: r(b.z - a.z) };
}

/** Hloubka bodu `a` (průmět na normálu úseku řezu) – stejná pro cílový bod. */
function depthAt(model: Model, s: Section, a: Vec3, uz: Vec2): number {
  const probe0 = sectionToModel(model, s, uz, 0);
  const probe1 = sectionToModel(model, s, uz, 1);
  const n = { x: probe1.x - probe0.x, y: probe1.y - probe0.y };
  return (a.x - probe0.x) * n.x + (a.y - probe0.y) * n.y;
}
