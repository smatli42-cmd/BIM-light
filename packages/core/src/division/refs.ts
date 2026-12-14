// Vazby dělicích čar na otvory (etapa D2): polohy ostění, osy, parapetu a nadpraží na úseku líce.
import type { Id } from '../ids/index.ts';

/** Otvor na úseku pro vazby čar: id a rozsah u, v. */
export interface RefOpening {
  readonly opening: { readonly id: Id };
  readonly u0: number;
  readonly u1: number;
  readonly v0: number;
  readonly v1: number;
}

/** Polohy otvorů pro vazby čar (etapa D2): ostění vlevo / vpravo, osa, parapet, nadpraží. */
export function openingRefs(openings: readonly RefOpening[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of openings) {
    const id = o.opening.id;
    out[`opening:${id}:left`] = o.u0;
    out[`opening:${id}:right`] = o.u1;
    out[`opening:${id}:axis`] = (o.u0 + o.u1) / 2;
    out[`sill:${id}`] = o.v0;
    out[`head:${id}`] = o.v1;
  }
  return out;
}
