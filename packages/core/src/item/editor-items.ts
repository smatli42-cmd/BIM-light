// Panely a díly v pohledech editoru skříně: výběr klikem a obrys vybraného kusu (docs/maketa-menu-nabytku.md 1.10).
// Označení výběru nese druh věci – `panel:`, `dil:` nebo `mezi:` + id kusu, stejně jako tyč a kování mají své předpony.
import { cutDepth, cutSign } from '../cabinet/editor-cut.ts';
import { boardBox, cabinetFrame, toLocal } from '../cabinet/frame.ts';
import { editorItems } from '../cabinet/editor-view.ts';
import { inFace, isPartPick, pickFaces } from '../cabinet/part-pick.ts';
import { cabinetSolids } from '../cabinet/solids.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { SpotView } from './face-spot.ts';
import { itemTemplateOf } from './frame.ts';
import { ghostBox } from './ghost-box.ts';
import { betweenOf, faceOf } from './mount-types.ts';
import type { Item } from './types.ts';

export const ITEM_PICKS = ['panel', 'dil', 'mezi'] as const;
export type ItemPick = (typeof ITEM_PICKS)[number];

/** Druh kusu ve výběru; null = kus není na ploše ani mezi skříněmi (spotřebič v přihrádce). */
export function itemPickKind(m: Model, it: Item): ItemPick | null {
  if (betweenOf(it)) return 'mezi';
  if (!faceOf(it)) return null;
  return itemTemplateOf(m, it)?.panel ? 'panel' : 'dil';
}

export function itemPickId(m: Model, it: Item): string | null {
  const kind = itemPickKind(m, it);
  return kind && `${kind}:${it.id}`;
}

const split = (pick: string): [string, string] => {
  const at = pick.indexOf(':');
  return [pick.slice(0, at), pick.slice(at + 1)];
};

/** Druh vybraného kusu z označení; null = není to panel ani díl. */
export const itemKindOf = (pick: string): ItemPick | null =>
  ITEM_PICKS.find((k) => k === split(pick)[0]) ?? null;

/** Kus z označení výběru. */
export const pickedItem = (m: Model, pick: string | undefined): Item | null =>
  pick && itemKindOf(pick) ? (m.items[split(pick)[1]] ?? null) : null;

/** Bod projektu v souřadnicích pohledu editoru (soustava skříně) a hloubka od pozorovatele. */
export function inView(m: Model, c: Cabinet, view: SpotView, p: Vec3): { at: Vec2; deep: number } {
  const f = cabinetFrame(m, c);
  const l = toLocal(f, p);
  const z = p.z - f.z0;
  if (view === 'front') return { at: { x: l.x, y: z }, deep: l.y };
  return view === 'section' ? { at: { x: l.y, y: z }, deep: cutSign(c) * l.x } : { at: l, deep: -z };
}

/** Obal kusu v pohledu editoru; null = kus nemá tvar. */
export function itemViewBox(m: Model, c: Cabinet, view: SpotView, it: Item) {
  const g = ghostBox(m, it);
  if (!g) return null;
  const pts = [...g.back, ...g.front].map((p) => inView(m, c, view, p));
  const [xs, ys] = [pts.map((p) => p.at.x), pts.map((p) => p.at.y)];
  return {
    ...{ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) },
    near: Math.min(...pts.map((p) => p.deep)),
  };
}

export function boardNear(c: Cabinet, b: Board, view: SpotView, p: Vec2, from: number): number | null {
  const k = boardBox(b);
  const right = cutSign(c) > 0;
  const [x, dx, y, dy, near] =
    view === 'front'
      ? [k.x, k.dx, k.z, k.dz, k.y]
      : view === 'section'
        ? [k.y, k.dy, k.z, k.dz, right ? k.x : -k.x - k.dx]
        : [k.x, k.dx, k.y, k.dy, -(k.z + k.dz)];
  if (view === 'section' && (right ? k.x + k.dx : -k.x) <= from) return null;
  return p.x > x && p.x < x + dx && p.y > y && p.y < y + dy ? near : null;
}

/** Nejbližší noha, lub, podnož nebo lišta pod bodem pohledu; v řezu ne díl celý před rovinou. */
function partNear(m: Model, c: Cabinet, view: SpotView, p: Vec2, from: number): number {
  const near = cabinetSolids(m, c).flatMap((x) => {
    if (!isPartPick(x.boardId)) return [];
    const faces = pickFaces(x).map((f) => f.map((q) => inView(m, c, view, q)));
    const deep = faces.flat().map((q) => q.deep);
    const hit = Math.max(...deep) > from && faces.some((f) => inFace(f.map((q) => q.at), p, 0)); // prettier-ignore
    return hit ? [Math.min(...deep)] : [];
  });
  return Math.min(Infinity, ...near);
}

/**
 * Panel nebo díl pod bodem pohledu editoru, nejbližší k pozorovateli; kus schovaný za dílcem ne. `skip` = dílce, které
 * pohled neukazuje (dvířka); v řezu se nepočítá nic před rovinou řezu.
 */
export function editorItemAt(
  m: Model,
  c: Cabinet,
  view: SpotView,
  p: Vec2,
  tol: number,
  skip?: (b: Board) => boolean,
): string | null {
  const from = view === 'section' ? cutDepth(c) : -Infinity;
  const hits = editorItems(m, c.id).flatMap((it) => {
    const pick = itemPickId(m, it);
    const k = pick && itemViewBox(m, c, view, it);
    const on = k && p.x >= k.x0 - tol && p.x <= k.x1 + tol && p.y >= k.y0 - tol && p.y <= k.y1 + tol;
    return on && k.near >= from ? [{ pick, near: k.near }] : [];
  });
  const boards = c.boards.flatMap((b) => (skip?.(b) ? [] : (boardNear(c, b, view, p, from) ?? [])));
  if (!hits.length) return null;
  const front = Math.min(partNear(m, c, view, p, from), ...boards);
  const best = hits.filter((h) => h.near < front + 0.5).sort((a, b) => a.near - b.near)[0];
  return best?.pick ?? null;
}
