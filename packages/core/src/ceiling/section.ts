// Podhled v řezu (návrh podhledů, kap. 5): desky podle skladby, nad nimi schematický rošt se závěsy a rámeček
// s výškou. Rozmístění profilů se neřeší, rošt je jen znázorněný po rozteči závěsů.
import { clipRect, rect, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { levelTextSize } from '../level-dim/symbol.ts';
import { elevationText } from '../level-dim/value.ts';
import type { Model } from '../model/types.ts';
import { cropToRange, horizontal, type CutPiece } from '../section/cut.ts';
import { atFrame, lineIntervals, toFrame, type SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { Section, SectionRange } from '../section/types.ts';
import { ceilingEdges, ceilingFaces } from './edges.ts';
import { hangLevel } from './hang.ts';
import { ringsOf } from './segments.ts';
import type { ShownCeiling } from './shown.ts';
import { mergedRegions, type CeilingRegion, type CeilingSolved } from './solve.ts';
import type { CeilingGridKind } from './types.ts';

const spans = (r: CeilingRegion, f: SectionFrame) => lineIntervals(f, ringsOf(r.polygons));

/** Řezané desky podhledu: jeden kus na vrstvu a úsek čáry řezu, svislá čela v celé tloušťce. */
export function suspendedCut(
  m: Model,
  s: CeilingSolved,
  f: SectionFrame,
  range: SectionRange | null,
): CutPiece[] {
  const piece = (materialId: Id, layer: number, box: readonly [number, number, number, number]) => {
    const [u0, z0, u1, z1] = box;
    const shapes = cropToRange([{ outer: rect(u0, z0, u1, z1), holes: [] }], range);
    const band = horizontal(u0, u1, z0, z1 - z0);
    return shapes.length ? [{ elementId: s.ceiling.id, materialId, core: false, shapes, band, layer }] : [];
  };
  const boards = mergedRegions(s).flatMap((r) => {
    let z = r.bottom;
    return r.type.layers.flatMap((l, layer): CutPiece[] => {
      const [z0, z1] = [z, z + l.thickness];
      z = z1;
      return spans(r, f).flatMap(([u0, u1]) => piece(l.materialId, layer, [u0, z0, u1, z1]));
    });
  });
  const faces = ceilingFaces(m, s).flatMap((x) =>
    lineIntervals(f, ringsOf(x.polygons)).flatMap(([u0, u1]) =>
      piece(x.type.layers[0]?.materialId ?? '', 0, [u0, x.z0, u1, x.z1]),
    ),
  );
  return [...boards, ...faces];
}

/** Čela za rovinou řezu: obdélník od spodku nižší úrovně k vyšší. */
function faceBoxes(m: Model, s: CeilingSolved, f: SectionFrame): { box: Vec2[]; depth: number }[] {
  const part = f.parts[0];
  if (!part) return [];
  return ceilingEdges(m, s).flatMap((e) => {
    const [p, q] = [toFrame(f, e.a), toFrame(f, e.b)].sort((x, y) => x.d - y.d);
    if (!p || !q || q.d - part.d0 <= 0) return [];
    // Kus hrany před rovinou řezu vidět není.
    const t = p.d < part.d0 ? (part.d0 - p.d) / (q.d - p.d) : 0;
    const start = p.u + (q.u - p.u) * t;
    const depth = Math.max(0, p.d - part.d0);
    const [u0, u1] = [Math.max(part.u0, Math.min(start, q.u)), Math.min(part.u1, Math.max(start, q.u))];
    return depth > f.depth || u1 - u0 < 1 ? [] : [{ box: rect(u0, e.bottom, u1, e.top), depth }];
  });
}

/** Podhled za rovinou řezu do hloubky pohledu; co rovina protíná, je nakreslené řezem. */
export function suspendedProjection(
  m: Model,
  s: CeilingSolved,
  f: SectionFrame,
  range: SectionRange | null,
): Projected[] {
  const part = f.parts[0];
  if (!part) return [];
  const seen = s.regions.flatMap((r) => {
    if (spans(r, f).length) return [];
    const pts = ringsOf(r.polygons)
      .flat()
      .map((p) => toFrame(f, p));
    const depth = Math.min(...pts.map((p) => p.d - part.d0));
    if (depth < 0 || depth > f.depth) return [];
    const us = pts.map((p) => p.u);
    const [u0, u1] = [Math.max(part.u0, Math.min(...us)), Math.min(part.u1, Math.max(...us))];
    return u1 > u0 ? [{ box: rect(u0, r.bottom, u1, r.top), depth }] : [];
  });
  seen.push(...faceBoxes(m, s, f));
  if (!seen.length) return [];
  const shapes: PlanePolygon[] = cropToRange(unionRings(seen.map((x) => x.box)), range);
  return shapes.length
    ? [{ elementId: s.ceiling.id, depth: Math.min(...seen.map((x) => x.depth)), shapes }]
    : [];
}

/** Obrysy profilu roštu kolem osy `u` nad deskami ve výšce `z` (mm); poslední je nejvýš. */
function profile(kind: CeilingGridKind, u: number, z: number): Vec2[][] {
  const box = (w: number, h: number, at = z) => rect(u - w / 2, at, u + w / 2, at + h);
  switch (kind) {
    case 'single':
      return [box(60, 27)];
    case 'double':
      return [box(60, 27), box(60, 27, z + 27)];
    case 'timber':
      return [box(50, 30)];
    case 'span':
      return [box(50, 50)];
    case 'tee':
      // Viditelný rošt T24: kazeta leží na pásnici, stojina jde vzhůru mezi kazetami.
      return [box(24, 2, z - 2), box(3, 38)];
  }
}

/** Rozmístění po úseku: stejné krajní mezery, rozteč nejvýš `spacing`. */
function stations(u0: number, u1: number, spacing: number): number[] {
  const n = Math.max(1, Math.round((u1 - u0) / spacing));
  return Array.from({ length: n }, (_, i) => u0 + ((i + 0.5) * (u1 - u0)) / n);
}

/** Část úsečky uvnitř rozsahu výšky řezu. */
const inRange = (z0: number, z1: number, r: SectionRange | null): [number, number] | null => {
  const [a, b] = r ? [Math.max(z0, r.bottom), Math.min(z1, r.top)] : [z0, z1];
  return b > a ? [a, b] : null;
};

function drawGrid(m: Model, s: Section, x: ShownCeiling, f: SectionFrame): Primitive[] {
  const [grid, hanger] = [x.g.item('ceiling.grid')?.stroke, x.g.item('ceiling.hanger')?.stroke];
  if (!grid && !hanger) return [];
  const id = x.s.ceiling.id;
  const line = (points: readonly Vec2[], closed: boolean, stroke: Stroke, role: string): Primitive => ({
    kind: 'line',
    points,
    closed,
    stroke,
    source: { elementId: id, role },
  });
  const d0 = (u: number) => f.parts.find((p) => u >= p.u0 && u <= p.u1)?.d0 ?? 0;
  return mergedRegions(x.s).flatMap((r) =>
    spans(r, f).flatMap(([u0, u1]) =>
      stations(u0, u1, r.type.grid.hangerSpacing).flatMap((u) => {
        const top = hangLevel(m, x.s, atFrame(f, u, d0(u)));
        const boxes = profile(r.type.grid.kind, u, r.top);
        const height = Math.max(...boxes.flat().map((p) => p.y));
        if (height > top) return [];
        const shown = s.range ? boxes.flatMap((b) => clipToRange(b, s.range as SectionRange)) : boxes;
        const rod = r.type.grid.kind === 'span' ? null : inRange(height, top, s.range);
        return [
          ...(grid ? shown.map((b) => line(b, true, grid, 'profil roštu podhledu')) : []),
          ...(hanger && rod
            ? [
                line(
                  [
                    { x: u, y: rod[0] },
                    { x: u, y: rod[1] },
                  ],
                  false,
                  hanger,
                  'závěs podhledu',
                ),
              ]
            : []),
        ];
      }),
    ),
  );
}

const clipToRange = (b: Vec2[], r: SectionRange): (readonly Vec2[])[] =>
  clipRect([{ outer: b, holes: [] }], rect(-1e7, r.bottom, 1e7, r.top)).map((p) => p.outer);

/** Rámeček s výškou pod podhledem uprostřed každého kusu řezu (maketa); do úzkého se nevejde a vynechá se. */
function drawLevel(m: Model, s: Section, x: ShownCeiling, f: SectionFrame): Primitive[] {
  const stroke = x.g.item('ceiling.level')?.stroke;
  if (!stroke) return [];
  const heightMm = levelTextSize(m.display.paperSizes);
  const source = { elementId: x.s.ceiling.id, role: 'výška podhledu' };
  const pieces = mergedRegions(x.s).flatMap((r) => spans(r, f).map((span) => ({ r, span })));
  return pieces.flatMap(({ r, span: [u0, u1] }): Primitive[] => {
    const text = elevationText(r.bottom);
    const w = (textWidth(text, heightMm) + heightMm) * s.scale;
    const h = heightMm * 1.8 * s.scale;
    if (u1 - u0 < w) return [];
    const at = { x: (u0 + u1) / 2, y: r.bottom - h };
    if (s.range && (at.y - h / 2 < s.range.bottom || at.y + h / 2 > s.range.top)) return [];
    const box = rect(at.x - w / 2, at.y - h / 2, at.x + w / 2, at.y + h / 2);
    return [
      { kind: 'line', points: box, closed: true, stroke, source },
      { kind: 'text', at, text, heightMm, angle: 0, color: stroke.color, source },
    ];
  });
}

/** Rošt, závěsy a výška podhledů protnutých řezem; v pohledu na fasádu nic. */
export const drawSuspendedDetails = (
  m: Model,
  s: Section,
  list: readonly ShownCeiling[],
  f: SectionFrame,
): Primitive[] =>
  s.kind === 'section' ? list.flatMap((x) => [...drawGrid(m, s, x, f), ...drawLevel(m, s, x, f)]) : [];
