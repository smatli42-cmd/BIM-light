// Polovalba (rozhodnutí 11, S2): hrana je do výšky zlomu štít (svislá rovina), nad zlomem valba se sklonem
// hrany. Výška zlomu se měří od referenční čáry (jako „výška štítu“; v Archicadu polovalba = štít do výšky
// + valbová rovina nad ním). V kostře hrana stojí do výšky zlomu a pak se posouvá (skeleton-wave.ts).
import type { Vec3 } from '../covering/frame.ts';

/** Obrys roviny polovalby rozdělený ve výšce zlomu na štít (dole) a valbu (nahoře, začíná zlomem). */
export function splitHalfHip(loop: readonly Vec3[], lift: number): { gable: Vec3[]; hip: Vec3[] } | null {
  const at = loop.map((p, k) => (k >= 2 && Math.abs(p.z - lift) < 1 ? k : -1)).filter((k) => k >= 0);
  const b1 = at[0];
  const b0 = at[at.length - 1];
  if (b1 === undefined || b0 === undefined || b1 === b0) return null;
  return {
    gable: [...loop.slice(0, b1 + 1), ...loop.slice(b0)],
    hip: [loop[b0] as Vec3, ...loop.slice(b1, b0)],
  };
}
