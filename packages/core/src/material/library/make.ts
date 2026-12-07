// Pomocník knihovny materiálů: záznam s výchozími hodnotami. Fyzikální vlastnosti [λ, ρ, c, μ] jsou
// orientační tabulkové hodnoty obecných druhů (ČSN 73 0540-3, EN ISO 10456), ne data výrobců;
// null = neurčeno (μ kovů a skla – parotěsné).
import type { Material, MaterialCategory } from '../types.ts';

/** Materiál knihovny: bez id a původu, s klíčem (itemId) pro odkaz na původ (základ 21). */
export type LibraryMaterial = Omit<Material, 'id' | 'source'> & { readonly key: string };

/** [λ W/(m·K), ρ kg/m³, c J/(kg·K), μ –]. */
export type Physics = readonly [number | null, number | null, number | null, number | null];

export const lib = (
  key: string,
  name: string,
  category: MaterialCategory,
  hatchId: string,
  color: string,
  [lambda, density, heatCapacity, mu]: Physics,
  extra: Partial<LibraryMaterial> = {},
): LibraryMaterial => ({
  key,
  name,
  category,
  color,
  hatchId,
  hatchPen: 1,
  lineColor: null,
  fillColor: null,
  transparent3D: false,
  joinLevelId: null,
  lambda,
  density,
  heatCapacity,
  mu,
  note: '',
  ...extra,
});
