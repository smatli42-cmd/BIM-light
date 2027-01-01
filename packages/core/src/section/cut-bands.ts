// Slití řezaných kousků jedné vrstvy stěny z více výškových pásů napojení (wall/geometry-bands.ts): kousky,
// které se dotýkají, tvoří jednu plochu; pás šrafy (izolace přes šířku) se vezme přes všechny jejich úseky.
import { unionAll, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { WallBandGeometry } from '../wall/geometry-bands.ts';
import type { LayerSpan } from '../wall/layers.ts';
import type { BandPart, CutPiece } from './cut.ts';

export interface LayerPiece {
  readonly layer: number;
  readonly piece: CutPiece;
}

const box = (pts: readonly Vec2[]) => ({
  u0: Math.min(...pts.map((p) => p.x)),
  u1: Math.max(...pts.map((p) => p.x)),
  z0: Math.min(...pts.map((p) => p.y)),
  z1: Math.max(...pts.map((p) => p.y)),
});

const touches = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) =>
  a.u0 <= b.u1 + 1 && b.u0 <= a.u1 + 1 && a.z0 <= b.z1 + 1 && b.z0 <= a.z1 + 1;

/** Z kterých výškových pásů je plocha slitá, zdola nahoru; jeden pás = nic. */
function bandParts(from: readonly CutPiece[]): BandPart[] | undefined {
  const out = new Map<number, BandPart>();
  for (const { layer, bandIndex, band } of from) {
    if (layer === undefined || bandIndex === undefined || out.has(bandIndex)) continue;
    const { start, end } = band.path;
    out.set(bandIndex, { layer, bandIndex, bottom: Math.min(start.y, end.y), top: Math.max(start.y, end.y) });
  }
  return out.size > 1 ? [...out.values()].sort((a, b) => a.bottom - b.bottom) : undefined;
}

function merged(pieces: readonly CutPiece[]): CutPiece[] {
  const first = pieces[0];
  if (!first) return [];
  const shapes = pieces
    .slice(1)
    .reduce<PlanePolygon[]>((acc, p) => unionAll(acc, p.shapes), [...first.shapes]);
  return shapes.map((shape) => {
    const b = box(shape.outer);
    const from = pieces.filter((p) => p.shapes.some((s) => touches(box(s.outer), b)));
    const [u0, u1] = [
      Math.min(...from.map((p) => p.band.path.start.x)),
      Math.max(...from.map((p) => p.band.path.start.x - p.band.sideB)),
    ];
    const ys = from.flatMap((p) => [p.band.path.start.y, p.band.path.end.y]);
    const band = {
      ...first.band,
      path: {
        kind: 'line' as const,
        start: { x: u0, y: Math.min(...ys) },
        end: { x: u0, y: Math.max(...ys) },
      },
      sideB: -(u1 - u0),
    };
    const parts = bandParts(from);
    return { ...first, shapes: [shape], band, ...(parts ? { merged: parts } : {}) };
  });
}

const reach = (p: CutPiece) => box(p.shapes.flatMap((s) => s.outer));

/**
 * Kousek vrstvy, ke kterému patří pás zateplení v ostění `p`: ten, kterého se dotýká (ve stěně s více výškovými pásy je
 * parapet a nadpraží zvlášť), jinak první; -1 = žádný.
 */
export function stripBody(pieces: readonly CutPiece[], p: CutPiece): number {
  const own = (q: CutPiece) => !q.strip && q.layer === p.layer && q.materialId === p.materialId;
  const near = pieces.findIndex((q) => own(q) && touches(reach(q), reach(p)));
  return near < 0 ? pieces.findIndex(own) : near;
}

type Groups = ReadonlyMap<number, readonly number[]>;

/** Pokračuje vrstva `a` nad hranicí výškových pásů jako `b`? Izolace jen beze změny tloušťky a polohy. */
function continues(a: LayerSpan, b: LayerSpan): boolean {
  if (a.layer.materialId !== b.layer.materialId || a.layer.function !== b.layer.function) return false;
  const [a0, a1] = [Math.min(a.from, a.to), Math.max(a.from, a.to)];
  const [b0, b1] = [Math.min(b.from, b.to), Math.max(b.from, b.to)];
  if (a.layer.function === 'insulation') return Math.abs(a0 - b0) < 1 && Math.abs(a1 - b1) < 1;
  return Math.min(a1, b1) - Math.max(a0, b0) > 1;
}

/**
 * Souvislé vrstvy přes výškové pásy skladby: pás → číslo skupiny každé vrstvy. Stejné zdivo soklu a hlavního
 * pásu je jeden kus, jiný materiál má hranici. Jedna skladba = skupina je pořadí vrstvy.
 */
export function layerGroups(bands: readonly WallBandGeometry[]): Groups {
  const out = new Map<number, readonly number[]>();
  let next = 0;
  let below: readonly { readonly span: LayerSpan; readonly id: number }[] = [];
  for (const b of bands) {
    if (out.has(b.band)) continue;
    const spans = b.geometry.layers.map((l) => l.span);
    const free = [...below];
    const ids = spans.map((s): number => {
      const j = free.findIndex((p) => continues(p.span, s));
      return j < 0 ? next++ : (free.splice(j, 1)[0]?.id ?? next++);
    });
    out.set(b.band, ids);
    below = spans.map((span, i) => ({ span, id: ids[i] ?? -1 }));
  }
  return out;
}

/** Kousky stejné vrstvy slité do souvislých ploch (pořadí vrstev zachované). */
export function mergeLayerPieces(pieces: readonly LayerPiece[], groups: Groups): CutPiece[] {
  // Pás zateplení v ostění má vlastní směr šrafy, s vrstvou se neslévá.
  const strips = pieces.filter((p) => p.piece.strip);
  const group = (p: LayerPiece) => groups.get(p.piece.bandIndex ?? 0)?.[p.layer] ?? 1e6 + p.layer;
  const solid = pieces.filter((p) => !p.piece.strip);
  const layers = [...new Set(solid.map(group))].sort((a, b) => a - b);
  return [
    ...layers.flatMap((l) => merged(solid.filter((p) => group(p) === l).map((p) => p.piece))),
    ...strips.map((p) => p.piece),
  ];
}
