// Vlastní kóty v pohledech editoru skříně (připomínka uživatele 2026-12-11 / 4): převod mezi lokální soustavou
// skříně a pohledem editoru (čelo, řez, půdorys), kóty k vykreslení a přichycení bodu k rohům a hranám dílců.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { editorCutOf } from './editor-cut.ts';
import { chainHorizontal, dimSegments, resolveDimPoints } from './dim-anchors.ts';
import type { EditorDim } from './editor-spaces.ts';
import { cabinetEditorSection } from './editor-view.ts';
import { cabinetBox, cabinetFrame, toLocal, toPlan } from './frame.ts';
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
  // Směr podle uložených bodů v kresbě: po změně rozměru se kóta neotočí (půdorys je natočený se skříní).
  const h = chainHorizontal(d.points.map((p) => map.to(p)));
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

/** Vzdálenost bodu od úsečky. */
function distTo(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
}

/**
 * Vlastní kóta pod bodem kresby pohledu (klik na kótovací čáru ji vybere – připomínka uživatele
 * k náhledu A1 2026-12-15 / 4); null = žádná do vzdálenosti tol.
 */
export function userDimAt(m: Model, c: Cabinet, view: CabinetDimView, p: Vec2, tol: number): string | null {
  for (const d of userDims(m, c, view)) {
    const h = d.dir === 'h';
    const [a, b] = h
      ? [
          { x: d.a.x, y: d.at },
          { x: d.b.x, y: d.at },
        ]
      : [
          { x: d.at, y: d.a.y },
          { x: d.at, y: d.b.y },
        ];
    // Jen kótovací čára: vynášecí čáry vedou přes dílce a klik na dílec musí vybrat dílec.
    if (distTo(p, a, b) <= tol && d.target.kind === 'user') return d.target.id;
  }
  return null;
}
