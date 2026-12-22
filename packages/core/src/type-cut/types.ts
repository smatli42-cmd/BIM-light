// Řez typem pro náhled v editoru typů: díly s plochami v mm (x vodorovně, y nahoru) a pořadím vrstvy.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { BandFrame } from '../hatch/band.ts';
import type { Id } from '../ids/index.ts';
import type { RoofPart } from '../section/cut.ts';
import type { CutPiece } from '../section/cut.ts';
import type { LayerFunction } from '../wall-type/types.ts';

export type CutPart = RoofPart | 'upturn' | 'coping';

export interface TypeCutPart {
  /** Vrstva upravovaného typu (index dat); null = doplněk typu nebo okolí. */
  readonly layer: number | null;
  readonly part?: CutPart;
  readonly materialId: Id;
  readonly fn: LayerFunction;
  readonly shapes: readonly PlanePolygon[];
  /** Pás vrstvy pro šrafu přes šířku (izolace). */
  readonly band: BandFrame;
}

export interface TypeCut {
  /** Díly upravovaného typu. */
  readonly own: readonly TypeCutPart[];
  /** Okolí (stěna u desky, atika, zeď pod střechou). */
  readonly env: readonly TypeCutPart[];
}

export const cutPart = (p: CutPiece, part?: CutPart): TypeCutPart => {
  const named = part ?? p.part;
  return {
    layer: p.layer ?? null,
    ...(named ? { part: named } : {}),
    materialId: p.materialId,
    fn: p.fn ?? 'finish',
    shapes: p.shapes,
    band: p.band,
  };
};
