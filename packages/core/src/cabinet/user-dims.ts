// Vlastní kóty v pohledech editoru skříně (připomínka uživatele 2026-12-11 / 4): převod mezi lokální soustavou
// skříně a pohledem editoru (čelo, řez, půdorys), kóty k vykreslení a přichycení bodu k rohům a hranám dílců.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { editorCutOf } from './editor-cut.ts';
import { chainHorizontal, dimSegments, resolveDimPoints } from './dim-anchors.ts';
import type { EditorDim } from './editor-spaces.ts';
import { cabinetEditorSection, editorBoardRects } from './editor-view.ts';
import { boardBox, boxOutline, cabinetBox, cabinetFrame, toLocal, toPlan } from './frame.ts';
import type { Cabinet, CabinetDim, CabinetDimView } from './types.ts';

export interface ViewMap {
  /** Lokální bod pohledu (čelo x, z; řez y, z; půdorys x, y) → souřadnice kresby pohledu. */
  to(p: Vec2): Vec2;
  from(q: Vec2): Vec2;
}

/** Převod pro čelo a řez: vodorovná souřadnice pohledu je lineární v jedné lokální ose. */
function sectionMap(m: Model, c: Cabinet, view: 'front' | 'section'): ViewMap {
  const cf = cabinetFrame(m, c);
  const f = effectiveFrame(m.sectionPresets, cabinetEditorSection(m, c, view));
  const x0 = cabinetBox(c).x + editorCutOf(c);
  const u = (t: number) => toFrame(f, view === 'front' ? toPlan(cf, t, 0) : toPlan(cf, x0, t)).u;
  const [u0, u1] = [u(0), u(1000)];
  return {
    to: (p) => ({ x: u0 + ((u1 - u0) * p.x) / 1000, y: cf.z0 + p.y }),
    from: (q) => ({ x: ((q.x - u0) * 1000) / (u1 - u0), y: q.y - cf.z0 }),
  };
}

export function viewMap(m: Model, c: Cabinet, view: CabinetDimView): ViewMap {
  if (view !== 'plan') return sectionMap(m, c, view);
  const cf = cabinetFrame(m, c);
  return { to: (p) => toPlan(cf, p.x, p.y), from: (q) => toLocal(cf, q) };
}

/** Řetězová kóta z bodů a bodu odsazení v pohledu (připomínka uživatele – 4: kóty jako řetěz). */
export function dimFromView(m: Model, c: Cabinet, view: CabinetDimView, pts: readonly Vec2[], o: Vec2) {
  const map = viewMap(m, c, view);
  const a = pts[0] as Vec2;
  const h = chainHorizontal(pts);
  return { view, points: pts.map((p) => map.from(p)), offset: h ? o.y - a.y : o.x - a.x };
}

/** Body kóty v souřadnicích kresby pohledu a poloha kótovací čáry (y vodorovné / x svislé kóty). */
export function userDimGeometry(m: Model, c: Cabinet, d: CabinetDim) {
  const map = viewMap(m, c, d.view);
  const pts = (resolveDimPoints(c, d) ?? d.points).map((p) => map.to(p));
  const h = chainHorizontal(pts);
  const a = pts[0] as Vec2;
  return { pts, h, at: h ? a.y + d.offset : a.x + d.offset };
}

/** Vlastní kóty pohledu jako kóty editoru: úsek po úseku řetězu (klik na číslo vybere celou kótu). */
export function userDims(m: Model, c: Cabinet, view: CabinetDimView): EditorDim[] {
  return (c.dims ?? [])
    .filter((d) => d.view === view)
    .flatMap((d) => {
      const segs = dimSegments(c, d);
      if (!segs) return [];
      const map = viewMap(m, c, d.view);
      const { h, at } = userDimGeometry(m, c, d);
      return segs.flatMap((s): EditorDim[] => {
        const value = Math.round(s.value);
        const target = { kind: 'user' as const, id: d.id, segment: s.index };
        return value < 1 ? [] : [{ a: map.to(s.a), b: map.to(s.b), dir: h ? 'h' : 'v', at, value, target }];
      });
    });
}

/** Obrysy dílců podle verze modelu – přichycení běží při každém pohybu myši (výkon, pravidla jádra). */
const ringCache = new WeakMap<Model, Map<string, Ring[]>>();

type Ring = { readonly id: string; readonly ring: Vec2[] };

/** Obrysy dílců v pohledu (pro přichycení). */
function rings(m: Model, c: Cabinet, view: CabinetDimView): Ring[] {
  let byKey = ringCache.get(m);
  if (!byKey) ringCache.set(m, (byKey = new Map()));
  const k = `${c.id}:${view}`;
  let hit = byKey.get(k);
  if (!hit) {
    const cf = cabinetFrame(m, c);
    hit =
      view !== 'plan'
        ? editorBoardRects(m, c, view).map((r) => ({ id: r.boardId, ring: r.ring }))
        : c.boards.map((b) => ({ id: b.id, ring: boxOutline(cf, boardBox(b)) }));
    byKey.set(k, hit);
  }
  return hit;
}

/** Přichycený bod pohledu a dílec, ke kterému patří (null = volný bod). */
export interface EditorSnapHit {
  readonly p: Vec2;
  readonly boardId: string | null;
}

/** Přichycení bodu pohledu: roh dílce, jinak hrana dílce (kolmý průmět), do vzdálenosti tol; jinak bod. */
export function editorSnapRef(
  m: Model,
  c: Cabinet,
  view: CabinetDimView,
  p: Vec2,
  tol: number,
): EditorSnapHit {
  const rs = rings(m, c, view);
  let best: EditorSnapHit | null = null;
  let dist = tol;
  for (const r of rs)
    for (const q of r.ring) {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d <= dist) [best, dist] = [{ p: q, boardId: r.id }, d];
    }
  if (best) return best;
  for (const r of rs)
    r.ring.forEach((a, i) => {
      const b = r.ring[(i + 1) % r.ring.length] as Vec2;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const q = { x: a.x + t * dx, y: a.y + t * dy };
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d <= dist) [best, dist] = [{ p: q, boardId: r.id }, d];
    });
  return best ?? { p, boardId: null };
}

/** Přichycení bodu pohledu (jen bod). */
export const editorSnap = (m: Model, c: Cabinet, view: CabinetDimView, p: Vec2, tol: number): Vec2 =>
  editorSnapRef(m, c, view, p, tol).p;
