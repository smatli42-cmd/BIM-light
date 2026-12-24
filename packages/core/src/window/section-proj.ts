// Okno / dveře v pohledu (fasáda) a za rovinou řezu (katalog okna-dveře 18, 20): rám, sloupky, křídla,
// sklo a parapet jako pohledové plochy v (u, z) výkresu – jen okno natočené k pohledu. Otvor ve stěně v pohledu
// má tvar okna (oblouk, kruh). Počítá se z modelu.
import { planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { hasSash } from '../panel-grid/types.ts';
import { toFrame, type SectionFrame } from '../section/frame.ts';
import { frameInner, frameOuter, openingShape, sashInner, shapedGrid, viewedType } from './outline.ts';
import { bodyPoint, fillPlace, type FillPlace } from './place.ts';
import { sillOutlines, sillRing } from './sill.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { FillPrefix } from './fill-items.ts';
import { allInside, clipMarks, clipShapes, viewBoxes, type DepthLine } from './view-clip.ts';
import { viewMarks, type ViewMark } from './view-marks.ts';

/** Převod roviny okna (x, z) v hloubce v do výkresu (u, z); null = okno není natočené k pohledu. */
function mapper(p: FillPlace, f: SectionFrame, v: number): ((q: Vec2) => Vec2) | null {
  const a = toFrame(f, bodyPoint(p, 0, v));
  const b = toFrame(f, bodyPoint(p, p.width, v));
  if (Math.abs(b.u - a.u) < 0.3 * p.width) return null;
  return (q) => ({ x: toFrame(f, bodyPoint(p, q.x, v)).u, y: p.bottom + q.y });
}

/** Obrys otvoru v pohledu (tvar okna) – nebo null (okno bokem / bez výplně / obdélník). */
export function fillOpeningShape(model: Model, o: Opening, f: SectionFrame): Vec2[] | null {
  const p = fillPlace(model, o);
  if (!p || p.type.shape.kind === 'rect') return null;
  const map = mapper(p, f, 0);
  return map ? openingShape(viewedType(p.type, p.fill.mirror, p.width, p.height)).map(map) : null;
}

export interface FillElevation {
  /** Hloubka líce rámu od roviny řezu (mm). */
  readonly depth: number;
  readonly shapes: readonly PlanePolygon[];
  /** Celý obrys okna i se sklem (zakrývání v pohledu na fasádu). */
  readonly cover: readonly PlanePolygon[];
  /** Značky otevírání a kování v (u, z) výkresu (window/view-marks.ts). */
  readonly marks: readonly ViewMark[];
}

/** Co se u okna / dveří v pohledu kreslí (položky kresby `window.*` / `door.*`, fillViewOptions). */
export interface FillViewOptions {
  readonly opening: boolean;
  readonly hardware: boolean;
  readonly rosette: boolean;
  readonly lock: boolean;
  readonly sills: boolean;
  /** Jen hlavní směr otevírání (volba položky window.viewOpening). */
  readonly mainOnly?: boolean;
}

const ALL: FillViewOptions = { opening: true, hardware: true, rosette: true, lock: false, sills: true };

/** Volby pohledu z položek kresby prvku; předpona podle druhu typu (okno / dveře). */
export function fillViewOptions(g: ElementGraphics, pre: FillPrefix): FillViewOptions {
  const opening = g.item(`${pre}.viewOpening`);
  return {
    opening: !!opening,
    hardware: !!g.item(`${pre}.viewHardware`),
    rosette: !!g.item(`${pre}.viewRosette`),
    lock: !!g.item(`${pre}.viewLock`),
    sills: !!g.item(`${pre}.sills`),
    mainOnly: opening?.options['mainOnly'] === true,
  };
}

const polys = (rings: readonly Vec2[][]): PlanePolygon[] =>
  rings.filter((r) => r.length >= 3).flatMap((r) => planePolygon(r));

/** Parapet na straně pohledu: leží na spodním ostění, šířka v pohledu z obrysu jádra (rovný / podle stěny). */
function sillRings(p: FillPlace, f: SectionFrame, outside: boolean): Vec2[][] {
  return sillOutlines(p)
    .filter((s) => (s.side === 'outer') === outside)
    .map((s) => {
      const us = sillRing(s).map((q) => toFrame(f, q).u);
      const [u0, u1] = [Math.min(...us), Math.max(...us)];
      const [z0, z1] = [p.bottom + s.z0, p.bottom + s.z1];
      return [
        { x: u0, y: z0 },
        { x: u1, y: z0 },
        { x: u1, y: z1 },
        { x: u0, y: z1 },
      ];
    });
}

/** Pohledové plochy okna: rám, sloupky, křídla a sklo; k tomu parapet, značky otevírání a kování podle stylu. */
export function fillElevation(
  model: Model,
  o: Opening,
  f: SectionFrame,
  opt: FillViewOptions = ALL,
): FillElevation | null {
  const p = fillPlace(model, o);
  if (!p) return null;
  // Líc rámu blíž k pohledu.
  const near = [p.frameDepth, p.frameDepth + p.type.frame.depth]
    .map((v) => ({ v, ...toFrame(f, bodyPoint(p, p.width / 2, v)) }))
    .sort((a, b) => a.d - b.d)[0] as { v: number; u: number; d: number };
  // Zalomený řez: každý úsek vidí jen své pásmo; okno se ořízne na výkres jako jeho stěna.
  const outside = near.v === p.frameDepth;
  const line = (v: number): DepthLine => [
    toFrame(f, bodyPoint(p, 0, v)),
    toFrame(f, bodyPoint(p, p.width, v)),
  ];
  const view = viewBoxes(f, line(near.v), line(outside ? 0 : p.thickness));
  if (!view) return null;
  const map = mapper(p, f, near.v);
  if (!map) return null;
  const v = viewedType(p.type, p.fill.mirror, p.width, p.height);
  const grid = shapedGrid(v);
  const rings: Vec2[][] = [frameOuter(v), frameInner(v), ...grid.bars.map((b) => b.polygon)];
  for (const sp of grid.panels)
    if (hasSash(sp.panel.op) && p.type.frame.sash > 0 && sp.panel.fill !== 'solid')
      rings.push(sp.polygon, sashInner(sp.polygon, p.type.frame.sash));
    else rings.push(sp.polygon);
  const sills = opt.sills ? sillRings(p, f, outside) : [];
  const marks = viewMarks(p, { ...opt, outside }).map((k) => ({ ...k, points: k.points.map(map) }));
  const cover = polys([frameOuter(v).map(map)]);
  const shapes = polys([...rings.map((r) => r.map(map)), ...sills]);
  if (
    allInside(
      shapes.flatMap((s) => s.outer),
      view.boxes,
    )
  )
    return { depth: view.depth, shapes, cover, marks };
  const cropped = clipShapes(shapes, view.boxes);
  if (!cropped.length) return null;
  return {
    depth: view.depth,
    shapes: cropped,
    cover: clipShapes(cover, view.boxes),
    marks: clipMarks(marks, view.boxes),
  };
}
