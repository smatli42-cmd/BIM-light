// Vlastní kóty v pohledech editoru skříně (připomínka uživatele 2026-12-11 / 4): převod mezi lokální soustavou
// skříně a pohledem editoru (čelo, řez, půdorys), kóty k vykreslení a přichycení bodu k rohům a hranám dílců.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { editorCutOf } from './editor-cut.ts';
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

/** Je řetěz bodů vodorovný (podle prvního a posledního bodu – delší průmět)? */
export const chainHorizontal = (pts: readonly Vec2[]) => {
  const [a, b] = [pts[0] as Vec2, pts[pts.length - 1] as Vec2];
  return Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
};

/** Řetězová kóta z bodů a bodu odsazení v pohledu (připomínka uživatele – 4: kóty jako řetěz). */
export function dimFromView(m: Model, c: Cabinet, view: CabinetDimView, pts: readonly Vec2[], o: Vec2) {
  const map = viewMap(m, c, view);
  const a = pts[0] as Vec2;
  const h = chainHorizontal(pts);
  return { view, points: pts.map((p) => map.from(p)), offset: h ? o.y - a.y : o.x - a.x };
}

/** Body kóty v souřadnicích kresby pohledu a poloha kótovací čáry (y vodorovné / x svislé kóty). */
export function userDimGeometry(m: Model, c: Cabinet, d: CabinetDim) {
  const pts = d.points.map((p) => viewMap(m, c, d.view).to(p));
  const h = chainHorizontal(pts);
  const a = pts[0] as Vec2;
  return { pts, h, at: h ? a.y + d.offset : a.x + d.offset };
}

/** Vlastní kóty pohledu jako kóty editoru: úsek po úseku řetězu (klik na číslo vybere celou kótu). */
export function userDims(m: Model, c: Cabinet, view: CabinetDimView): EditorDim[] {
  return (c.dims ?? [])
    .filter((d) => d.view === view)
    .flatMap((d) => {
      const { pts, h, at } = userDimGeometry(m, c, d);
      const along = (p: Vec2) => (h ? p.x : p.y);
      const order = [...pts].sort((p, q) => along(p) - along(q));
      return order.slice(1).flatMap((b, i): EditorDim[] => {
        const a = order[i] as Vec2;
        const value = Math.round(along(b) - along(a));
        return value < 1 ? [] : [{ a, b, dir: h ? 'h' : 'v', at, value, target: { kind: 'user', id: d.id } }];
      });
    });
}

/** Obrysy dílců podle verze modelu – přichycení běží při každém pohybu myši (výkon, pravidla jádra). */
const ringCache = new WeakMap<Model, Map<string, Vec2[][]>>();

/** Obrysy dílců v pohledu (pro přichycení). */
function rings(m: Model, c: Cabinet, view: CabinetDimView): Vec2[][] {
  let byKey = ringCache.get(m);
  if (!byKey) ringCache.set(m, (byKey = new Map()));
  const k = `${c.id}:${view}`;
  let hit = byKey.get(k);
  if (!hit) {
    const cf = cabinetFrame(m, c);
    hit =
      view !== 'plan'
        ? editorBoardRects(m, c, view).map((r) => r.ring)
        : c.boards.map((b) => boxOutline(cf, boardBox(b)));
    byKey.set(k, hit);
  }
  return hit;
}

/** Přichycení bodu pohledu: roh dílce, jinak hrana dílce (kolmý průmět), do vzdálenosti tol; jinak bod. */
export function editorSnap(m: Model, c: Cabinet, view: CabinetDimView, p: Vec2, tol: number): Vec2 {
  const rs = rings(m, c, view);
  let best: Vec2 | null = null;
  let dist = tol;
  for (const q of rs.flat()) {
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d <= dist) [best, dist] = [q, d];
  }
  if (best) return best;
  for (const r of rs)
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length] as Vec2;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const q = { x: a.x + t * dx, y: a.y + t * dy };
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d <= dist) [best, dist] = [q, d];
    });
  return best ?? p;
}
