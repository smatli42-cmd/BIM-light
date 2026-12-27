// Grafika na dílci pod bodem pohledu editoru skříně (atyp A6): vybrat jde jen ta, kterou je v pohledu vidět zepředu.
import { editorCutOf } from '../cabinet/editor-cut.ts';
import { FITTING_PREFIX } from '../cabinet/fittings.ts';
import { cabinetBox } from '../cabinet/frame.ts';
import {
  boardFace,
  graphicBox,
  graphicCentre,
  graphicsOf,
  toFacePoint,
  type GraphicFitting,
} from '../cabinet/graphic.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { Vec2 } from '../geometry/index.ts';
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
function nearOf(view: SpotView, b: Board, f: GraphicFitting): number | null {
  const { out, origin } = boardFace(b, f.side);
  if (view === 'front') return out.y < 0 ? origin.y : null;
  if (view === 'section') return out.x < 0 ? origin.x : null;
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

/** Označení výběru grafiky pod bodem (soustava skříně); schovaná za jiným dílcem ne. */
export function editorGraphicAt(
  c: Cabinet,
  view: SpotView,
  p: Vec2,
  tol: number,
  skip?: (b: Board) => boolean,
): string | null {
  const from = view === 'section' ? cabinetBox(c).x + editorCutOf(c) : -Infinity;
  const hits = graphicsOf(c)
    .filter(({ b, f }) => !skip?.(b) && on(b, f, view, p, tol))
    .flatMap(({ b, f }) => {
      const near = nearOf(view, b, f);
      return near !== null && near >= from ? [{ id: f.id, near }] : [];
    });
  if (!hits.length) return null;
  const boards = c.boards.flatMap((b) => (skip?.(b) ? [] : (boardNear(b, view, p, from) ?? [])));
  const front = Math.min(...boards, Infinity);
  // Později přidaná leží navrchu.
  const best = hits.filter((h) => h.near < front + 0.5).sort((a, b) => a.near - b.near);
  const top = best.filter((h) => h.near === best[0]?.near).at(-1);
  return top ? FITTING_PREFIX + top.id : null;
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
