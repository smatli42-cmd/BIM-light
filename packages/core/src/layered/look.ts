// Čáry a šrafa řezané konstrukce z položek kresby (návrh nastavení zobrazení 2.6, etapa NZ4; základ 11):
// společné pro půdorys stěn a řez (stěna, deska, střecha, trám). Vypnutá položka = null.
import type { Stroke } from '../drawing/primitives.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { LayeredKind } from './scope.ts';

export interface CutLook {
  readonly outline: Stroke | null;
  /** Hranice vrstev z různých materiálů. */
  readonly layer: Stroke | null;
  /** Čára vrstvy zvolená ve skladbě (marks.ts); null nebo chybí = nekreslí se. */
  readonly mark?: Stroke | null;
  /** Hranice nosného jádra; null = kreslí se jako hranice vrstvy. */
  readonly core: Stroke | null;
  /** Dělicí čára stejného materiálu sousedních prvků; null = průchozí materiál. */
  readonly seam: Stroke | null;
  /** Výplň a šrafa materiálu; u dřeva řezaného napříč zvlášť (kříž místo šrafy). */
  readonly hatch: boolean;
  readonly crossHatch: boolean;
}

export function layeredLook(kind: LayeredKind, g: ElementGraphics): CutLook {
  const hatch = g.item(`${kind}.hatch`) !== null;
  return {
    outline: g.item(`${kind}.cut`)?.stroke ?? null,
    layer: g.item(`${kind}.layers`)?.stroke ?? null,
    mark: g.item(`${kind}.mark`)?.stroke ?? null,
    core: g.item(`${kind}.core`)?.stroke ?? null,
    seam: g.item(`${kind}.seam`)?.stroke ?? null,
    hatch,
    crossHatch: hatch,
  };
}

/** Trám: jeden materiál bez vrstev; šrafa podélného a příčného řezu zvlášť (ČSN 01 3420, beam/csn.ts). */
export const beamLook = (g: ElementGraphics): CutLook => ({
  outline: g.item('beam.cut')?.stroke ?? null,
  layer: null,
  core: null,
  seam: null,
  hatch: g.item('beam.hatch') !== null,
  crossHatch: g.item('beam.hatchCross') !== null,
});
