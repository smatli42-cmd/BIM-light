// Místo pod kurzorem na ploše nábytku (docs/maketa-menu-nabytku.md 5 a 6, „ruční umístění“): z pohledu editoru skříně,
// z paprsku 3D kamery i z půdorysu vyjde táž věc – hostitel, strana a bod v soustavě plochy (u, v). Uložení kusu, kóty
// i přichycení pak počítají všechny pohledy stejně.
import { boardBox, cabinetBox, cabinetFrame, toLocal, toPlan } from '../cabinet/frame.ts';
import { editorCutOf } from '../cabinet/editor-cut.ts';
import { uncutBoard } from '../cabinet/plinth-cut.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { insideRing } from '../covering/clip-line.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { faceFrame, type FaceFrame } from './face-frame.ts';
import { isUpright, type FaceHost, type MountSide } from './mount-types.ts';
import { uprightSides } from './side-face.ts';

/** Místo na ploše; `seen` = kterou souřadnici kurzor opravdu ukázal (deska z boku ukazuje jen jednu). */
export interface FaceSpot {
  readonly host: FaceHost;
  readonly side: MountSide;
  readonly u: number;
  readonly v: number;
  readonly seen: 'both' | 'u' | 'v';
}

export interface Ray {
  readonly from: Vec3;
  readonly dir: Vec3;
}

/** Bod plochy (u, v) v soustavě projektu; `out` = o kolik před plochou. */
export function spotPoint(f: FaceFrame, side: MountSide, u: number, v: number, out = 0): Vec3 {
  if (isUpright(side)) {
    const p = toPlan(f, u, out);
    return { ...p, z: f.z0 + v };
  }
  return { ...toPlan(f, u, v), z: f.z0 + (side === 'top' ? out : -out) };
}

/** Bod projektu v soustavě plochy. */
export function toFace(f: FaceFrame, side: MountSide, p: Vec3): Vec2 {
  const l = toLocal(f, p);
  return isUpright(side) ? { x: l.x, y: p.z - f.z0 } : l;
}

const dot3 = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const normalOf = (f: FaceFrame, side: MountSide): Vec3 =>
  isUpright(side) ? { ...f.ey, z: 0 } : { x: 0, y: 0, z: side === 'top' ? 1 : -1 };

export const boardSides = (b: Pick<Board, 'orientation'>): readonly MountSide[] =>
  b.orientation === 'flat' ? ['top', 'bottom'] : uprightSides(b);

export interface Face {
  readonly host: FaceHost;
  readonly side: MountSide;
}

/** Strany všech dílců skříně; `skip` = dílce, které pohled neukazuje (otevřená dvířka). */
export const cabinetFaces = (c: Cabinet, skip?: (b: Board) => boolean): Face[] =>
  c.boards
    .filter((b) => !skip?.(b))
    .flatMap((b) => boardSides(b).map((side) => ({ host: { board: [c.id, b.id] as const }, side })));

/** Nejbližší plocha přivrácená k pozorovateli, kterou paprsek protne. */
export function spotOnRay(m: Model, faces: readonly Face[], ray: Ray): (FaceSpot & { t: number }) | null {
  let best: (FaceSpot & { t: number }) | null = null;
  for (const { host, side } of faces) {
    const f = faceFrame(m, host, side);
    if (!f) continue;
    const n = normalOf(f, side);
    const down = dot3(ray.dir, n);
    if (down > -1e-6) continue;
    const o = spotPoint(f, side, 0, 0);
    const gap = { x: o.x - ray.from.x, y: o.y - ray.from.y, z: o.z - ray.from.z };
    const t = dot3(gap, n) / down;
    if (t < 0 || (best && t >= best.t)) continue;
    const { from, dir } = ray;
    const at = toFace(f, side, { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t });
    if (f.rings.some((r) => insideRing(at, r))) best = { host, side, u: at.x, v: at.y, seen: 'both', t };
  }
  return best;
}

export type SpotView = 'front' | 'section' | 'plan';
type Axis = 'x' | 'y' | 'z';
/** Osy pohledu v soustavě skříně: vodorovná, svislá, do hloubky. */
const AXES: Readonly<Record<SpotView, readonly [Axis, Axis, Axis]>> = {
  front: ['x', 'z', 'y'],
  section: ['y', 'z', 'x'],
  plan: ['x', 'y', 'z'],
};

/** Paprsek pohledu editoru bodem p (soustava skříně: čelo x, z; řez y, z; půdorys x, y). */
function viewRay(m: Model, c: Cabinet, view: SpotView, p: Vec2, at: number): Ray {
  const f = cabinetFrame(m, c);
  const k = cabinetBox(c);
  if (view === 'plan')
    return { from: { ...toPlan(f, p.x, p.y), z: f.z0 + k.z + k.dz + 1 }, dir: { x: 0, y: 0, z: -1 } };
  if (view === 'front')
    return { from: { ...toPlan(f, p.x, k.y - 1), z: f.z0 + p.y }, dir: { ...f.ey, z: 0 } };
  return { from: { ...toPlan(f, k.x + at, p.x), z: f.z0 + p.y }, dir: { ...f.ex, z: 0 } };
}

interface Edge {
  readonly spot: FaceSpot;
  readonly gap: number;
  readonly near: number;
}

/** Rozsah kvádru dílce v ose. */
const spanOf = (b: Board, a: Axis): readonly [number, number] => {
  const k = boardBox(b);
  const d = { x: k.dx, y: k.dy, z: k.dz }[a];
  return [k[a], k[a] + d];
};
const THIN = { side: 'x', front: 'y', flat: 'z' } as const;

/** Dílec viděný z hrany: kurzor do `tol` od něj míří na stranu, u které stojí; do hloubky platí střed dílce. */
function edgeSpot(c: Cabinet, b: Board, view: SpotView, p: Vec2, tol: number): Edge | null {
  const [h, , deep] = AXES[view];
  const thin = THIN[b.orientation];
  if (thin === deep) return null;
  const across = thin === h ? p.x : p.y;
  const along = thin === h ? p.y : p.x;
  const long = thin === h ? AXES[view][1] : h;
  const [a0, a1] = spanOf(b, thin);
  const [l0, l1] = spanOf(b, long);
  const gap = Math.max(a0 - across, across - a1, 0);
  if (gap > tol || along < l0 || along > l1) return null;
  const [near, far] = boardSides(b);
  // U vodorovného dílce je první strana horní, u svislého ta s menší souřadnicí.
  const low = across < (a0 + a1) / 2;
  const side = (b.orientation === 'flat' ? !low : low) ? near : far;
  const seen = long === (b.orientation === 'side' ? 'y' : 'x') ? 'u' : 'v';
  // Výška se měří od spodní hrany nezkráceného boku (side-face.ts).
  const whole = uncutBoard(b);
  const v0 = long === 'z' ? whole.z : l0;
  const [u, v] = seen === 'u' ? [along - l0, whole.width / 2] : [b.length / 2, along - v0];
  const [d0, d1] = spanOf(b, deep);
  return side
    ? { spot: { host: { board: [c.id, b.id] }, side, u, v, seen }, gap, near: view === 'plan' ? -d1 : d0 }
    : null;
}

/**
 * Místo pod bodem pohledu editoru skříně: deska kolmá k pohledu do `tol` mm od kurzoru, jinak plocha přivrácená
 * k pozorovateli. null = pod kurzorem nábytek není.
 */
export function editorSpot(
  m: Model,
  c: Cabinet,
  view: SpotView,
  p: Vec2,
  tol: number,
  o: { readonly skip?: (b: Board) => boolean; readonly cut?: number } = {},
): FaceSpot | null {
  const cut = o.cut ?? editorCutOf(c);
  const hit = spotOnRay(m, cabinetFaces(c, o.skip), viewRay(m, c, view, p, cut));
  const k = cabinetBox(c);
  const start = view === 'front' ? k.y - 1 : view === 'section' ? k.x + cut : -(k.z + k.dz + 1);
  const depth = hit ? start + hit.t : Infinity;
  const edges = c.boards
    .filter((b) => !o.skip?.(b) && (view !== 'section' || spanOf(b, 'x')[1] > k.x + cut))
    .flatMap((b) => edgeSpot(c, b, view, p, tol) ?? [])
    .filter((e) => e.near < depth - 0.5)
    .sort((a, b) => a.gap - b.gap || a.near - b.near);
  if (edges[0]) return edges[0].spot;
  if (!hit) return null;
  const { t: _t, ...spot } = hit;
  return spot;
}

/** Svislá strana nábytku nebo jeho deska pod bodem půdorysu; `reach` = dosah k boku zvenku (mm). */
export function sideInPlan(m: Model, storeyId: Id, p: Vec2, reach: number): FaceSpot | null {
  let best: (FaceSpot & { gap: number }) | null = null;
  for (const c of Object.values(m.cabinets ?? {})) {
    if (c.storeyId !== storeyId) continue;
    const k = cabinetBox(c);
    const l = toLocal(cabinetFrame(m, c), p);
    if (l.x > k.x && l.x < k.x + k.dx && l.y > k.y && l.y < k.y + k.dy) continue;
    for (const b of c.boards) {
      const e = b.orientation === 'flat' ? null : edgeSpot(c, b, 'plan', l, reach);
      if (e && (!best || e.gap < best.gap)) best = { ...e.spot, gap: e.gap };
    }
  }
  if (!best) return null;
  const { gap: _gap, ...spot } = best;
  return spot;
}
