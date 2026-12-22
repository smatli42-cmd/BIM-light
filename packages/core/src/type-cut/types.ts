// Řez typem pro náhled v editoru typů: díly s plochami v mm (x vodorovně, y nahoru) a pořadím vrstvy.
import { vec } from '../geometry/index.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { BandFrame } from '../hatch/band.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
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
  /** Materiály dílů: projektu a okolí náhledu. */
  readonly materials: Model['materials'];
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

/** Řez posunutý v rovině obrázku. */
export const shifted = (c: TypeCut, dx: number, dy: number): TypeCut => {
  const at = (p: { x: number; y: number }) => vec(p.x + dx, p.y + dy);
  const move = (p: TypeCut['own'][number]): TypeCut['own'][number] => ({
    ...p,
    shapes: p.shapes.map((s) => ({ outer: s.outer.map(at), holes: s.holes.map((h) => h.map(at)) })),
    band: { ...p.band, path: { ...p.band.path, start: at(p.band.path.start), end: at(p.band.path.end) } },
  });
  return { ...c, own: c.own.map(move), env: c.env.map(move) };
};
