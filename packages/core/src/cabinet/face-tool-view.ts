// Nástroj „Na plochu“ v pohledu editoru (navrh-atyp-nabytek-2 3.6, A1c): z bodu pohledu a volby (rozdělit,
// otvor, přidat desku) spočítá dílec pod kurzorem, příkaz a náhled výsledku v kresbě pohledu. Rozhraní jen
// kreslí náhled a spustí příkaz – stejný výsledek dá AI příkazem (základ 6).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { boxRange, VIEW_AXES, type LocalAxis } from './dim-anchors.ts';
import { boardPlaneMap, boardPlaneView } from './editor-board-plane.ts';
import { editorBoardsAt } from './editor-pick.ts';
import {
  addedOrientation,
  addedRole,
  boardPlaneAxes,
  boxAtFace,
  inwardFace,
  pointOnBoard,
} from './face-tool.ts';
import { boardBox, type LocalBox } from './frame.ts';
import type { Board, Cabinet, CabinetDimView } from './types.ts';
import { viewMap } from './user-dims.ts';

export type FaceToolMode = 'split' | 'hole' | 'add';
export const FACE_TOOL_MODES: readonly FaceToolMode[] = ['split', 'hole', 'add'];
export const FACE_TOOL_NAMES: Readonly<Record<FaceToolMode, string>> = {
  split: 'Rozdělit dílec',
  hole: 'Otvor nebo výřez',
  add: 'Přidat desku k ploše',
};

/** Výchozí otvor nástroje (mm); rozměr se pak mění v info boxu výřezu. */
export const FACE_HOLE = { width: 100, depth: 60 } as const;

export interface FaceAction {
  readonly boardId: string;
  readonly command: { readonly name: string; readonly params: Record<string, unknown> };
  /** Náhled v kresbě pohledu: čára rozdělení (2 body) nebo obrys (4 body). */
  readonly preview: readonly Vec2[];
  readonly label: string;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Obdélník po dvou lokálních osách pohledu → body kresby. */
function rectOf(map: { to(p: Vec2): Vec2 }, k: LocalBox, [ha, va]: readonly [LocalAxis, LocalAxis]) {
  const [[x0, x1], [y0, y1]] = [boxRange(k, ha), boxRange(k, va)];
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ].map((p) => map.to(p));
}

function split(m: Model, c: Cabinet, view: CabinetDimView, b: Board, q: Vec2, swap: boolean) {
  const axes = VIEW_AXES[view];
  const plane = boardPlaneAxes(b.orientation);
  const vis = axes.filter((a) => plane.includes(a));
  if (!vis.length) return 'Dílec tu vidíš z boku – rozděl ho v jiném pohledu.';
  const k = boardBox(b);
  const size = (a: LocalAxis) => boxRange(k, a)[1] - boxRange(k, a)[0];
  const longer =
    vis.length === 1 ? vis[0] : size(vis[0] as LocalAxis) >= size(vis[1] as LocalAxis) ? vis[0] : vis[1];
  const axis = (swap && vis.length === 2 ? vis.find((a) => a !== longer) : longer) as LocalAxis;
  const h = axis === axes[0];
  const at = Math.round(h ? q.x : q.y);
  const [lo, hi] = boxRange(k, h ? axes[1] : axes[0]);
  const map = viewMap(m, c, view);
  const preview = h
    ? [map.to({ x: at, y: lo }), map.to({ x: at, y: hi })]
    : [map.to({ x: lo, y: at }), map.to({ x: hi, y: at })];
  const params = { cabinetId: c.id, boardId: b.id, axis, at };
  return {
    boardId: b.id,
    command: { name: 'cabinet.splitBoard', params },
    preview,
    label: `rozdělit ${axis} = ${at}`,
  };
}

function hole(m: Model, c: Cabinet, view: CabinetDimView, b: Board, w: Vec2) {
  if (boardPlaneView(b) !== view)
    return 'Otvor se vkládá v pohledu, kde dílec leží v rovině (záda a čela na čele, bok v řezu, police v půdorysu).';
  const pm = boardPlaneMap(m, c, b);
  const uv = pm.from(w);
  const [x, y, hw, hd] = [r1(uv.x), r1(uv.y), FACE_HOLE.width / 2, FACE_HOLE.depth / 2];
  const preview = [
    { x: x - hw, y: y - hd },
    { x: x + hw, y: y - hd },
    { x: x + hw, y: y + hd },
    { x: x - hw, y: y + hd },
  ].map((p) => pm.to(p));
  const params = { cabinetId: c.id, boardId: b.id, x, y, ...FACE_HOLE, radius: 0 };
  return { boardId: b.id, command: { name: 'cutout.add', params }, preview, label: 'otvor 100 × 60' };
}

function add(m: Model, c: Cabinet, view: CabinetDimView, b: Board, q: Vec2) {
  const axes = VIEW_AXES[view];
  const role = addedRole(b);
  const orientation = addedOrientation(b, role);
  const point = pointOnBoard(b, axes, { x: Math.round(q.x), y: Math.round(q.y) });
  const k = boxAtFace(c, b, inwardFace(c, b), point, orientation, c.roles[role]?.thickness ?? 18);
  if (typeof k === 'string') return k;
  const params = { cabinetId: c.id, boardId: b.id, point };
  const preview = rectOf(viewMap(m, c, view), k, axes);
  return { boardId: b.id, command: { name: 'cabinet.addBoardAt', params }, preview, label: 'deska k ploše' };
}

/**
 * Akce nástroje v bodě `w` kresby pohledu: dílec pod kurzorem (nejbližší k pozorovateli), příkaz a náhled.
 * `swap` = rozdělit druhým směrem (Shift). null = pod kurzorem není dílec; text = proč to tu nejde.
 */
export function faceToolAction(
  m: Model,
  c: Cabinet,
  view: CabinetDimView,
  w: Vec2,
  mode: FaceToolMode,
  swap: boolean,
  tol: number,
): FaceAction | string | null {
  const id = editorBoardsAt(m, c, view, w, tol).find((x) => !x.includes(':'));
  const b = id ? c.boards.find((x) => x.id === id) : undefined;
  if (!b) return null;
  const q = viewMap(m, c, view).from(w);
  if (mode === 'split') return split(m, c, view, b, q, swap);
  if (mode === 'hole') return hole(m, c, view, b, w);
  return add(m, c, view, b, q);
}
