// Výšky podest schodiště pro výškové kóty (K5, navrh-schodiste-2 část 5.1: „výškové kóty všech podest – čistá
// i hrubá“): čistá = horní líc podesty z kostry (nášlap), hrubá = horní líc nosné konstrukce pod pochozí
// vrstvou (díl stupnice skladby na podestách, u rámu pochozí vrstva typu). Kóta odkazuje na zónu stopy.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { stairGeometryOf } from './geometry.ts';
import { partsOfKind } from './parts/types.ts';
import type { StairType } from './types.ts';

/** Tloušťka pochozí vrstvy na podestě (mm): stupnice skladby s `landings`, u rámu nášlap typu, jinak 0. */
export function landingFinish(t: StairType): number {
  if (t.assembly?.parts.length)
    return partsOfKind(t.assembly.parts, 'tread').find((p) => p.landings)?.thickness ?? 0;
  return t.landing === 'frame' ? t.treads.thickness : 0;
}

/** Úroveň podesty zóny `zone` nad ±0 (mm); `rough` = hrubá (bez pochozí vrstvy); null = podesta není. */
export function stairLandingLevel(model: Model, stairId: Id, zone: number, rough = false): number | null {
  const s = model.stairs?.[stairId];
  if (!s || s.footprint[zone]?.kind !== 'landing') return null;
  const g = stairGeometryOf(model, s);
  if (typeof g === 'string') return null;
  const l = g.skeleton.landings.find((x) => x.zone === zone);
  if (!l) return null;
  return Math.round((l.z - (rough ? landingFinish(g.type) : 0)) * 10) / 10;
}

/** Zóny podest schodiště (indexy stopy). */
export const landingZones = (model: Model, stairId: Id): number[] =>
  (model.stairs?.[stairId]?.footprint ?? []).flatMap((z, i) => (z.kind === 'landing' ? [i] : []));
