// Kde okno, dveře a řezaná stěna na výkrese řezu a pohledu jsou: obrys prvku, jeho viditelná část a strana, na
// kterou jde popiska proříznutého prvku (u okna a dveří vnější líc jako v půdorysu, u stěny líc její značky).
import type { Path, Vec2 } from '../geometry/index.ts';
import { nearestOnPath, sub } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { atFrame, type SectionFrame } from '../section/frame.ts';
import { openingShapes } from '../section/pick.ts';
import { shownWallCut } from '../section/shown-cut.ts';
import type { Section } from '../section/types.ts';
import type { SectionElements } from '../section/visible.ts';
import type { WallTag } from '../tag/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { Wall } from '../wall/types.ts';
import { bodyPoint, type FillPlace } from '../window/place.ts';
import { boxOf, corners, touches, union, type Box } from './box.ts';
import type { Stand } from './place.ts';
import type { Sight } from './seen.ts';

/** Mezera mezi lícem a popiskou na papíře (mm), stejná jako v půdorysu. */
const GAP = 3;

/** Prvek na výkrese: obrys, strana popisky a viditelná část. */
export interface Standing {
  readonly outline: Vec2[];
  readonly stand: Stand;
}

/** Vodorovný směr na výkrese, kterým míří vektor půdorysu; 0 = míří k divákovi nebo od něj. */
const sheetSide = (f: SectionFrame, v: Vec2): 1 | -1 | 0 => {
  const u = v.x * f.right.x + v.y * f.right.y;
  return Math.abs(u) < 1e-6 ? 0 : u > 0 ? 1 : -1;
};

/** Okna a dveře stěny, která je na výkrese vidět, a jejich plochy podle id. */
export function openingStands(
  m: Model,
  els: SectionElements,
  f: SectionFrame,
  scale: number,
  sight: Sight,
): (o: Opening, p: FillPlace) => Standing | null {
  const byWall = new Map<Id, ReturnType<typeof openingShapes>>();
  const shown = new Map(els.walls.map((x) => [x.wall.id, x.wall]));
  return (o, p) => {
    const wall = shown.get(o.hostId);
    if (!wall) return null;
    const shapes = byWall.get(wall.id) ?? openingShapes(m, wall, f);
    byWall.set(wall.id, shapes);
    const own = shapes.find((x) => x.id === o.id);
    if (!own) return null;
    const outline = corners(boxOf(own.shapes.flatMap((x) => x.outer)));
    const part = sight.part(o.id, outline);
    if (!part) return null;
    // Řez podél stěny ukazuje okno po délce, popiska pak patří na střed jako u pohledu zepředu.
    const across = part.x1 - part.x0 <= 2 * p.thickness;
    const cut = own.depth < 0 && across;
    const out = sub(bodyPoint(p, p.width / 2, 0), bodyPoint(p, p.width / 2, 1));
    return { outline, stand: { part, side: cut ? sheetSide(f, out) : 0, gap: GAP * scale } };
  };
}

/** Souvislé kusy řezu stěny (nadpraží a parapet zvlášť); vyhraje nejvyšší, při shodě spodní. */
function tallest(boxes: readonly Box[]): Box | null {
  let groups: Box[] = [];
  for (const b of boxes) {
    const near = groups.filter((g) => touches(g, b, 1));
    groups = [...groups.filter((g) => !near.includes(g)), near.reduce(union, b)];
  }
  const height = (b: Box) => b.y1 - b.y0;
  return groups.sort((a, b) => height(b) - height(a) || a.y0 - b.y0)[0] ?? null;
}

/** Směr od stěny na straně její značky v půdorysu; bez značky u referenčního líce. */
function wallSide(m: Model, w: Wall, f: SectionFrame, tag: WallTag | undefined, u: number): 1 | -1 | 0 {
  if (tag?.side === 'on') return 0;
  const { faces } = wallGeometry(m, w, Number.NEGATIVE_INFINITY);
  // Oblouk má líc na každém místě jinam, rozhoduje místo řezu.
  const cut = atFrame(f, u, f.parts.find((p) => u >= p.u0 && u <= p.u1)?.d0 ?? 0);
  const near = (path: Path) => nearestOnPath(path, cut).point;
  return sheetSide(f, sub(near(faces[tag?.side ?? 'ref']), near(faces.axis)));
}

/** Řezaná stěna na výkrese; null = rovina ji neprotíná. */
export function wallStanding(
  m: Model,
  s: Section,
  x: SectionElements['walls'][number],
  f: SectionFrame,
  tag: WallTag | undefined,
): Standing | null {
  const pieces = shownWallCut(m, x, f, s.range).flatMap((p) => p.shapes.map((q) => boxOf(q.outer)));
  const part = tallest(pieces);
  if (!part) return null;
  const { faces } = wallGeometry(m, x.wall, Number.NEGATIVE_INFINITY).section;
  const across = part.x1 - part.x0 <= 2 * Math.abs(faces.ref - faces.opp);
  const side = across ? wallSide(m, x.wall, f, tag, (part.x0 + part.x1) / 2) : 0;
  return { outline: corners(part), stand: { part, side, gap: m.display.paperSizes.extensionGap * s.scale } };
}
