// Podhled v řezu (návrh podhledů, kap. 5): desky podle skladby, nad nimi schematický rošt se závěsy a rámeček
// s výškou. Rozmístění profilů se neřeší, rošt je jen znázorněný po rozteči závěsů.
import { clipRect, rect } from '../covering/polygon.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { levelTextSize } from '../level-dim/symbol.ts';
import { elevationText } from '../level-dim/value.ts';
import type { Model } from '../model/types.ts';
import { cropToRange, horizontal, type CutPiece } from '../section/cut.ts';
import { atFrame, lineIntervals, type SectionFrame } from '../section/frame.ts';
import type { Projected } from '../section/projection.ts';
import type { Section, SectionRange } from '../section/types.ts';
import { MASK_COLOR, SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { withoutBoxes } from '../beam-box/cuts.ts';
import { ceilingBoards } from './edge-bodies.ts';
import { cutAttic, drawAtticDetails } from './attic-section.ts';
import { cutEdges, drawEdgeParts } from './edge-section.ts';
import { bodiesInView } from './edge-view.ts';
import { hangLevel } from './hang.ts';
import { boxOf, type LevelBox } from './level-box.ts';
import { panelGrid } from './panel-grid.ts';
import { drawFelt, jointStations } from './panel-section.ts';
import { ringsOf } from './segments.ts';
import type { ShownCeiling } from './shown.ts';
import { drawSheetParts } from './sheet-parts.ts';
import { mergedRegions, type CeilingRegion, type CeilingSolved } from './solve.ts';
import type { CeilingGridKind } from './types.ts';

/** Plochy podhledu bez kaslíků na trám: nad nimi rošt ani závěsy nejsou. */
const openRegions = (m: Model, s: CeilingSolved) => withoutBoxes(m, s.regions, s.ceiling.status);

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
  const boards = mergedRegions(ceilingBoards(m, s)).flatMap((r) => {
    let z = r.bottom;
    return r.type.layers.flatMap((l, layer): CutPiece[] => {
      const [z0, z1] = [z, z + l.thickness];
      z = z1;
      return spans(r, f).flatMap(([u0, u1]) => piece(l.materialId, layer, [u0, z0, u1, z1]));
    });
  });
  return [...boards, ...cutEdges(m, s, f, range), ...cutAttic(m, s, f, range)];
}

/** Podhled za rovinou řezu do hloubky pohledu; co rovina protíná, je nakreslené řezem. */
export const suspendedProjection = (
  m: Model,
  s: CeilingSolved,
  f: SectionFrame,
  range: SectionRange | null,
): Projected[] =>
  bodiesInView(
    m,
    s,
    f,
    range,
    suspendedCut(m, s, f, range).flatMap((p) => p.shapes),
  );

/** Obrysy profilu roštu kolem osy `u` nad deskami ve výšce `z` (mm), T profil od spodního líce kazet; poslední je nejvýš. */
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

/** Profily roštu protnuté řezem: u kazet T profil v každé spáře a závěs po jejich rozteči, jinak jen znázorněné. */
function gridPlaces(m: Model, x: ShownCeiling, f: SectionFrame) {
  const spread = (r: CeilingRegion) =>
    spans(r, f)
      .flatMap(([u0, u1]) => stations(u0, u1, r.type.grid.hangerSpacing))
      .map((u) => ({ u, hung: true }));
  const [tiled, plain] = [true, false].map((on) =>
    openRegions(m, x.s).filter((r) => on === (r.type.grid.kind === 'tee' && r.type.panel?.kind === 'tile')),
  ) as [CeilingRegion[], CeilingRegion[]];
  return [
    ...mergedRegions(plain).map((r) => ({ r, at: spread(r) })),
    ...tiled.map((r) => {
      const grid = panelGrid(x.s, r.levelId);
      const { panel, grid: tee } = r.type;
      const every = Math.max(1, Math.round(tee.hangerSpacing / (panel?.kind === 'tile' ? panel.width : 1)));
      return { r, at: (grid ? jointStations(grid, f) : []).map((u, i) => ({ u, hung: i % every === 0 })) };
    }),
  ];
}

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
  return gridPlaces(m, x, f).flatMap(({ r, at }) =>
    at.flatMap(({ u, hung }) => {
      const top = hangLevel(m, x.s, atFrame(f, u, d0(u)));
      const boxes = profile(r.type.grid.kind, u, r.type.grid.kind === 'tee' ? r.bottom : r.top);
      const height = Math.max(...boxes.flat().map((p) => p.y));
      if (height > top) return [];
      const shown = s.range ? boxes.flatMap((b) => clipToRange(b, s.range as SectionRange)) : boxes;
      const rod = r.type.grid.kind === 'span' || !hung ? null : inRange(height, top, s.range);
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
  );
}

const clipToRange = (b: Vec2[], r: SectionRange): (readonly Vec2[])[] =>
  clipRect([{ outer: b, holes: [] }], rect(-1e7, r.bottom, 1e7, r.top)).map((p) => p.outer);

/** Obálky ploch podhledu za řezem, přes které by rámeček výšky ležel (níž zavěšený pás, ostrůvek). */
function facesBehind(m: Model, s: Section, x: ShownCeiling, f: SectionFrame): LevelBox[] {
  if (x.s.levels.length < 2) return [];
  return suspendedProjection(m, x.s, f, s.range)
    .filter((p) => s.depth === null || p.depth <= s.depth)
    .flatMap((p) => p.shapes.map((q) => boxOf(q.outer)));
}

/** Střed rámečku pod výškou `z`: těsně pod podhledem, nebo až pod plochami za ním (ZN2812-4). */
function levelSpot(z: number, w: number, h: number, u: number, behind: readonly LevelBox[]): number {
  const hits = (y: number) =>
    behind.filter(
      (b) => b.y0 < z - 1 && b.x0 < u + w / 2 && b.x1 > u - w / 2 && b.y0 < y + h * 0.7 && b.y1 > y - h * 0.7,
    );
  let y = z - h;
  for (let own = hits(y); own.length; own = hits(y)) y = Math.min(...own.map((b) => b.y0)) - h;
  return y;
}

/** Rámeček s výškou pod podhledem uprostřed každého kusu řezu (maketa); do úzkého se nevejde a vynechá se. */
function drawLevel(m: Model, s: Section, x: ShownCeiling, f: SectionFrame, mask: boolean): Primitive[] {
  const stroke = x.g.item('ceiling.level')?.stroke;
  if (!stroke) return [];
  const heightMm = levelTextSize(m.display.paperSizes);
  const source = { elementId: x.s.ceiling.id, role: 'výška podhledu' };
  const pieces = mergedRegions(openRegions(m, x.s)).flatMap((r) => spans(r, f).map((span) => ({ r, span })));
  const behind = facesBehind(m, s, x, f);
  const h = heightMm * 1.8 * s.scale;
  const shown = (y: number) => !s.range || (y - h / 2 >= s.range.bottom && y + h / 2 <= s.range.top);
  return pieces.flatMap(({ r, span: [u0, u1] }): Primitive[] => {
    const text = elevationText(r.bottom);
    const w = (textWidth(text, heightMm) + heightMm) * s.scale;
    if (u1 - u0 < w) return [];
    const u = (u0 + u1) / 2;
    const near = r.bottom - h;
    const free = levelSpot(r.bottom, w, h, u, behind);
    const at = { x: u, y: shown(free) ? free : near };
    if (!shown(at.y)) return [];
    const box = rect(at.x - w / 2, at.y - h / 2, at.x + w / 2, at.y + h / 2);
    const back = {
      kind: 'fill' as const,
      polygon: box,
      color: MASK_COLOR,
      transparency: 0,
      source: { ...source, role: SYMBOL_MASK_ROLE },
    };
    // Odsunutý rámeček spojí s jeho podhledem odkazová čára.
    const leader = [
      { x: u, y: r.bottom },
      { x: u, y: at.y + h / 2 },
    ];
    return [
      ...(mask ? [back] : []),
      ...(at.y < near - 1 ? [{ kind: 'line' as const, points: leader, closed: false, stroke, source }] : []),
      { kind: 'line', points: box, closed: true, stroke, source },
      { kind: 'text', at, text, heightMm, angle: 0, color: stroke.color, source },
    ];
  });
}

/** Rošt, závěsy a výška podhledů protnutých řezem; `sheet` = řez výkresu podhledů. V pohledu na fasádu nic. */
export const drawSuspendedDetails = (
  m: Model,
  s: Section,
  list: readonly ShownCeiling[],
  f: SectionFrame,
  sheet: boolean,
): Primitive[] => {
  if (s.kind !== 'section') return [];
  return list.flatMap((x) => [
    ...(sheet ? drawSheetParts(m, s, x, f) : []),
    ...drawFelt(s, x, f),
    ...drawGrid(m, s, x, f),
    ...drawEdgeParts(m, s, x, f),
    ...drawAtticDetails(m, s, x, f),
    // Detail má míry v kótách, výšky úrovní patří řezu.
    ...(s.ceilingDetail ? [] : drawLevel(m, s, x, f, sheet)),
  ]);
};
