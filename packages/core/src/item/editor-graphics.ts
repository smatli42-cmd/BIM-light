// Grafika na dílci pod bodem pohledu editoru skříně (atyp A6): vybrat jde jen ta, kterou je v pohledu vidět zepředu.
import { cutDepth, cutSign } from '../cabinet/editor-cut.ts';
import { FITTING_PREFIX } from '../cabinet/fittings.ts';
import { cabinetFrame, toLocal } from '../cabinet/frame.ts';
import { graphicLines } from '../cabinet/graphic-decals.ts';
import {
  boardFace,
  graphicBox,
  graphicCentre,
  graphicsOf,
  toFacePoint,
  type GraphicFitting,
} from '../cabinet/graphic.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { boardNear } from './editor-items.ts';
import type { SpotView } from './face-spot.ts';

/** Bod pohledu na ploše, která stojí v hloubce `o`. */
const lift = (view: SpotView, p: Vec2, o: { x: number; y: number; z: number }) =>
  view === 'front'
    ? { x: p.x, y: o.y, z: p.y }
    : view === 'section'
      ? { x: o.x, y: p.x, z: p.y }
      : { x: p.x, y: p.y, z: o.z };

/** Hloubka plochy od pozorovatele, když je k němu otočená; jinak null. */
function nearOf(c: Cabinet, view: SpotView, b: Board, f: GraphicFitting): number | null {
  const { out, origin } = boardFace(b, f.side);
  if (view === 'front') return out.y < 0 ? origin.y : null;
  if (view === 'section') return out.x * cutSign(c) < 0 ? origin.x * cutSign(c) : null;
  return out.z > 0 ? -origin.z : null;
}

function on(b: Board, f: GraphicFitting, view: SpotView, p: Vec2, tol: number): boolean {
  const face = boardFace(b, f.side);
  const [q, m, g] = [
    toFacePoint(face, lift(view, p, face.origin)),
    graphicCentre(face, f.graphic),
    f.graphic,
  ];
  const a = ((g.angle ?? 0) * Math.PI) / 180;
  const [x, y] = [q.x - m.x, q.y - m.y];
  return (
    Math.abs(x * Math.cos(a) + y * Math.sin(a)) <= g.width / 2 + tol &&
    Math.abs(y * Math.cos(a) - x * Math.sin(a)) <= g.height / 2 + tol
  );
}

type Skip = (b: Board) => boolean;
const cutFrom = (c: Cabinet, view: SpotView) => (view === 'section' ? cutDepth(c) : -Infinity);

/** Nezakrývá místo ve vzdálenosti `near` jiný dílec? */
function open(c: Cabinet, view: SpotView, p: Vec2, near: number, skip?: Skip): boolean {
  const from = cutFrom(c, view);
  return c.boards.every((b) => skip?.(b) || (boardNear(c, b, view, p, from) ?? Infinity) > near - 0.5);
}

/** Označení výběru grafiky pod bodem (soustava skříně); schovaná za jiným dílcem ne. */
export function editorGraphicAt(
  c: Cabinet,
  view: SpotView,
  p: Vec2,
  tol: number,
  skip?: Skip,
): string | null {
  const hits = graphicsOf(c).flatMap(({ b, f }) => {
    const near = skip?.(b) || !on(b, f, view, p, tol) ? null : nearOf(c, view, b, f);
    return near !== null && near >= cutFrom(c, view) && open(c, view, p, near, skip)
      ? [{ id: f.id, near }]
      : [];
  });
  // Později přidaná leží navrchu.
  const first = Math.min(...hits.map((h) => h.near));
  const top = hits.filter((h) => h.near === first).at(-1);
  return top ? FITTING_PREFIX + top.id : null;
}

interface Lines {
  readonly assets: Model['assets'];
  readonly by: Map<Skip | undefined, Partial<Record<SpotView, Vec2[][]>>>;
}
const drawn = new WeakMap<Cabinet, Lines>();

/** Obrysy kresby grafiky, kterou pohled ukazuje zepředu a nezakrytou (soustava skříně); pro stejnou skříň jednou. */
export function viewGraphicLines(m: Model, c: Cabinet, view: SpotView, skip?: Skip): Vec2[][] {
  let own = drawn.get(c);
  if (own?.assets !== m.assets) drawn.set(c, (own = { assets: m.assets, by: new Map() }));
  const views = own.by.get(skip) ?? {};
  own.by.set(skip, views);
  return (views[view] ??= linesOf(m, c, view, skip));
}

function linesOf(m: Model, c: Cabinet, view: SpotView, skip?: Skip): Vec2[][] {
  const own = graphicsOf(c);
  if (!own.length) return [];
  const g = cabinetFrame(m, c);
  const flat = (p: Vec3): Vec2 => {
    const q = toLocal(g, p);
    return view === 'plan' ? q : { x: view === 'front' ? q.x : q.y, y: p.z - g.z0 };
  };
  return own.flatMap(({ b, f }) => {
    const near = skip?.(b) ? null : nearOf(c, view, b, f);
    if (near === null || near < cutFrom(c, view)) return [];
    const [a, , z] = graphicViewRing(b, f, view) as [Vec2, Vec2, Vec2];
    const mid = { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 };
    return open(c, view, mid, near, skip) ? graphicLines(m, c, f).map((r) => r.map(flat)) : [];
  });
}

/** Obdélník grafiky v pohledu (soustava skříně) pro obrys výběru. */
export function graphicViewRing(b: Board, f: GraphicFitting, view: SpotView): Vec2[] {
  const k = graphicBox(b, f);
  const [x, dx, y, dy] =
    view === 'front'
      ? [k.x, k.dx, k.z, k.dz]
      : view === 'section'
        ? [k.y, k.dy, k.z, k.dz]
        : [k.x, k.dx, k.y, k.dy];
  return [
    { x, y },
    { x: x + dx, y },
    { x: x + dx, y: y + dy },
    { x, y: y + dy },
  ];
}
