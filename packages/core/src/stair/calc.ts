// Výpočet stupňů (katalog-schodiste 12, ČSN 73 4130, vzor Ardit „Schodiště 170/290“): počet výšek n je
// nejmenší, při kterém h = H / n ≤ max. výška stupně typu; h se nezaokrouhluje; b = krok − 2h dolů na celé mm,
// nejméně min. hloubka stupně typu. Sklon tg α = h / b; podchodná výška 1500 + 750 / cos α.

export interface StairSteps {
  /** Konstrukční výška H (mm). */
  readonly height: number;
  /** Počet výšek (stupňů) n. */
  readonly risers: number;
  /** Výška stupně h = H / n (mm, přesně). */
  readonly riser: number;
  /** Šířka stupně b (mm, celé). */
  readonly tread: number;
  /** Sklon ramene (°). */
  readonly slope: number;
}

const EPS = 1e-9;

/** Počet výšek, výška a šířka stupně. `fixedRisers` = pevný počet (jinak nejmenší vyhovující). */
export function stairSteps(
  height: number,
  riserMax: number,
  treadMin: number,
  stepTarget = 630,
  fixedRisers?: number,
): StairSteps {
  const risers = Math.max(1, fixedRisers ?? Math.ceil(height / riserMax - EPS));
  const riser = height / risers;
  const tread = Math.max(treadMin, Math.floor(stepTarget - 2 * riser + EPS));
  return { height, risers, riser, tread, slope: (Math.atan2(riser, tread) * 180) / Math.PI };
}

/** Podchodná výška podle ČSN 73 4130: 1500 + 750 / cos α (mm). */
export const requiredHeadroom = (slopeDeg: number): number =>
  1500 + 750 / Math.cos((slopeDeg * Math.PI) / 180);

/** Popis ramene „16 × 172,5/280“ (h na 0,1 mm, desetinná čárka). */
export function stepsLabel(risers: number, riser: number, tread: number): string {
  const h = (Math.round(riser * 10) / 10).toString().replace('.', ',');
  return `${risers} × ${h}/${Math.round(tread)}`;
}
