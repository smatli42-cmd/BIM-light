// Okno / dveře v pohledu (fasáda) a za rovinou řezu (katalog okna-dveře 18, 20): rám, sloupky, křídla,
// sklo a parapet jako pohledové plochy v (u, z) výkresu – jen okno natočené k pohledu. Otvor ve stěně v pohledu
// má tvar okna (oblouk, kruh). Počítá se z modelu.
import { planePolygon, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { toFrame, type SectionFrame } from '../section/frame.ts';
import type { FrontDepth } from '../section/front.ts';
import { frameOuter, viewedType, viewRings } from './outline.ts';
import { bodyPoint, fillPlace, type FillPlace } from './place.ts';
import { sillOutlines, sillRing } from './sill.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { FillPrefix } from './fill-items.ts';
import {
  allInside,
  clipMarks,
  clipShapes,
  EDGE_ON,
  viewBoxes,
  type DepthLine,
  type ViewBox,
} from './view-clip.ts';
import { viewMarks, type ViewMark } from './view-marks.ts';

/** Převod roviny okna (x, z) v hloubce v do výkresu (u, z); null = okno není natočené k pohledu. */
function mapper(p: FillPlace, f: SectionFrame, v: number): ((q: Vec2) => Vec2) | null {
  const a = toFrame(f, bodyPoint(p, 0, v));
  const b = toFrame(f, bodyPoint(p, p.width, v));
  if (Math.abs(b.u - a.u) < EDGE_ON * p.width) return null;
  return (q) => ({ x: toFrame(f, bodyPoint(p, q.x, v)).u, y: p.bottom + q.y });
}

export interface FillElevation {
  /** Hloubka líce rámu od roviny řezu (mm). */
  readonly depth: number;
  /** Hloubka líce rámu v místě u, když okno stojí šikmo k pohledu. */
  readonly front?: FrontDepth;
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

/** Svislá rovina okna v hloubce `v` na výkrese: kde je vidět, jak daleko za řezem a převod bodů (x, z). */
export interface PlaneInView {
  readonly boxes: readonly ViewBox[];
  readonly depth: number;
  /** Hloubka v místě u, když okno stojí šikmo k pohledu. */
  readonly front?: FrontDepth;
  readonly map: (q: Vec2) => Vec2;
}

/** `face` = hloubka líce stěny na straně pohledu; null = není vidět nebo stojí bokem. */
export function planeInView(p: FillPlace, f: SectionFrame, v: number, face: number): PlaneInView | null {
  const line = (d: number): DepthLine => [
    toFrame(f, bodyPoint(p, 0, d)),
    toFrame(f, bodyPoint(p, p.width, d)),
  ];
  // Zalomený řez: každý úsek vidí jen své pásmo; okno se ořízne na výkres jako jeho stěna.
  const view = viewBoxes(f, line(v), line(face));
  const map = view && mapper(p, f, v);
  if (!map) return null;
  const [a, b] = line(v);
  // Šikmo k pohledu jeden kraj okna ustupuje: zeď a ostění ho zakryjí podle hloubky v tom místě.
  const slope = (b.d - a.d) / (b.u - a.u);
  const at = (u: number) => view.depth + slope * (u - (a.u + b.u) / 2);
  const front = Math.abs(b.d - a.d) > 1 ? { front: Object.assign(at, { breaks: [a.u, b.u] }) } : {};
  return { boxes: view.boxes, depth: view.depth, ...front, map };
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
  const outside = near.v === p.frameDepth;
  const view = planeInView(p, f, near.v, outside ? 0 : p.thickness);
  if (!view) return null;
  const { map } = view;
  const front = view.front ? { front: view.front } : {};
  const v = viewedType(p.type, p.fill.mirror, p.width, p.height);
  const sills = opt.sills ? sillRings(p, f, outside) : [];
  const marks = viewMarks(p, { ...opt, outside }).map((k) => ({ ...k, points: k.points.map(map) }));
  const cover = polys([frameOuter(v).map(map)]);
  const shapes = polys([...viewRings(v).map((r) => r.map(map)), ...sills]);
  if (
    allInside(
      shapes.flatMap((s) => s.outer),
      view.boxes,
    )
  )
    return { depth: view.depth, ...front, shapes, cover, marks };
  const cropped = clipShapes(shapes, view.boxes);
  if (!cropped.length) return null;
  return {
    depth: view.depth,
    ...front,
    shapes: cropped,
    cover: clipShapes(cover, view.boxes),
    marks: clipMarks(marks, view.boxes),
  };
}
