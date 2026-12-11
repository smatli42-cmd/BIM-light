// Vlastní kóty v pohledech editoru skříně (připomínka uživatele 2026-12-11 / 4): převod mezi lokální soustavou
// skříně a pohledem editoru (čelo, řez, půdorys), kóty k vykreslení a přichycení bodu k rohům a hranám dílců.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { editorCutOf } from './editor-cut.ts';
import type { EditorDim } from './editor-spaces.ts';
import { cabinetEditorSection, editorBoardRects } from './editor-view.ts';
import { boardBox, boxOutline, cabinetBox, cabinetFrame, toLocal, toPlan } from './frame.ts';
import type { Cabinet, CabinetDimView } from './types.ts';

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

/** Kóta ze dvou bodů a bodu odsazení v pohledu: vodorovná / svislá podle delšího průmětu. */
export function dimFromView(m: Model, c: Cabinet, view: CabinetDimView, a: Vec2, b: Vec2, o: Vec2) {
  const map = viewMap(m, c, view);
  const h = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
  return { view, a: map.from(a), b: map.from(b), offset: h ? o.y - a.y : o.x - a.x };
}

/** Vlastní kóty pohledu jako kóty editoru (číslo = délka průmětu; klik na číslo kótu vybere). */
export function userDims(m: Model, c: Cabinet, view: CabinetDimView): EditorDim[] {
  const own = (c.dims ?? []).filter((d) => d.view === view);
  if (!own.length) return [];
  const map = viewMap(m, c, view);
  return own.map((d) => {
    const [a, b] = [map.to(d.a), map.to(d.b)];
    const h = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
    return {
      a,
      b,
      dir: h ? 'h' : 'v',
      at: h ? a.y + d.offset : a.x + d.offset,
      value: Math.round(h ? Math.abs(b.x - a.x) : Math.abs(b.y - a.y)),
      target: { kind: 'user', id: d.id },
    };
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
