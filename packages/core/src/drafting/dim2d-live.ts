// Navázaná kóta 2D (ED4; AutoCAD DIMASSOC 2): body kóty se počítají živě z kótované kresby – oblouk a kružnice
// (poloměr, průměr, délka oblouku), dvě čáry (úhel), dva úchyty nebo bod vložení bloku, čára nebo dvě
// rovnoběžné čáry (lineární / zarovnaná, standard 2.20). Když
// kótované zmizí nebo se změní jeho druh, kóta měří své uložené body (AutoCAD: kóta se odpojí).
import { arcData, dist, intersect, carrierOf, type Path, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { footOn, straight } from './dim2d-pick.ts';
import { shapeSegments } from './path.ts';
import { shapeVertices } from './transform.ts';
import type { DraftDimRef, DraftItem, DraftShape } from './types.ts';

type DimShape = Extract<DraftShape, { kind: 'dim' }>;
const isArc = (p: Path | undefined): p is Extract<Path, { kind: 'arc' }> =>
  !!p && p.kind === 'arc' && Math.abs(p.bulge) > 1e-9;

/** Úsek položky podle vazby (jen vazba na úsek), nebo undefined. */
function edgeOf(m: Model, r: DraftDimRef | undefined): Path | undefined {
  if (!r || !('edge' in r)) return undefined;
  const d = m.drafts[r.draftId];
  return d && d.shape.kind !== 'dim' ? shapeSegments(d.shape)[r.edge] : undefined;
}

/** Bod podle vazby (úchyt položky nebo bod vložení bloku vlastníka). */
function pointOf(m: Model, owner: DraftItem['owner'], r: DraftDimRef | undefined): Vec2 | undefined {
  if (!r) return undefined;
  if ('base' in r) return owner.kind === 'block' ? m.blocks?.[owner.blockId]?.base : undefined;
  if (!('vertex' in r)) return undefined;
  const d = m.drafts[r.draftId];
  return d && d.shape.kind !== 'dim' ? shapeVertices(d.shape)[r.vertex] : undefined;
}

/** Oblouk / kružnice: střed, poloměr a konce proti směru hodin. */
function arcOf(p: Extract<Path, { kind: 'arc' }>) {
  const a = arcData(p);
  const [s, e] = p.bulge > 0 ? [p.start, p.end] : [p.end, p.start];
  return { c: a.center, r: a.radius, s, e };
}

const along = (c: Vec2, r: number, toward: Vec2): Vec2 => {
  const d = dist(c, toward) || 1;
  return { x: c.x + ((toward.x - c.x) * r) / d, y: c.y + ((toward.y - c.y) * r) / d };
};

/** Body kóty po dosazení vazeb (bez vazeb nebo s neplatnou vazbou uložené body). */
export function liveDimPoints(m: Model, d: DraftItem, s: DimShape): readonly Vec2[] {
  const refs = s.refs ?? [];
  const pts = s.points;
  const at = pts[pts.length - 1] as Vec2;
  if (!refs.length) return pts;
  if (s.dim === 'radius' || s.dim === 'diameter' || s.dim === 'arcLength') {
    const e = edgeOf(m, refs[0]);
    if (!isArc(e)) return pts;
    const a = arcOf(e);
    if (s.dim === 'arcLength') return [a.c, a.s, a.e, at];
    return [a.c, along(a.c, a.r, pts[1] as Vec2), at];
  }
  if (s.dim === 'angle') {
    const [e1, e2] = [edgeOf(m, refs[0]), edgeOf(m, refs[1])];
    if (!e1 || !e2 || e1.kind !== 'line' || e2.kind !== 'line') return pts;
    const v = intersect(carrierOf(e1), carrierOf(e2))[0];
    if (!v) return pts;
    const far = (e: Path) => (dist(e.start, v) > dist(e.end, v) ? e.start : e.end);
    return [v, far(e1), far(e2), at];
  }
  return linePoints(m, d, refs, at) ?? pts;
}

/**
 * Lineární / zarovnaná kóta (standard 2.20): jedna čára = její délka; dvě rovnoběžné čáry = kolmá vzdálenost
 * místem polohy; bod + čára = kolmá vzdálenost bodu; dva body (úchyty, bod vložení). Null = vazba neplatí.
 */
function linePoints(m: Model, d: DraftItem, refs: readonly DraftDimRef[], at: Vec2): Vec2[] | null {
  const [r0, r1] = refs;
  const e0 = edgeOf(m, r0);
  const e1 = edgeOf(m, r1);
  if (refs.length === 1) return e0 && straight(e0) ? [e0.start, e0.end, at] : null;
  if (e1 && !straight(e1)) return null;
  if (e0 && e1) {
    if (!straight(e0)) return null;
    const a = footOn(at, e0);
    return [a, footOn(a, e1), at];
  }
  const a = pointOf(m, d.owner, r0);
  if (a && e1) return [a, footOn(a, e1), at];
  const b = pointOf(m, d.owner, r1);
  return a && b ? [a, b, at] : null;
}

/** Kóta 2D s živými body (pro kresbu a výběr); ostatní tvary beze změny. */
export function liveDimShape(m: Model, d: DraftItem): DraftShape {
  const s = d.shape;
  return s.kind === 'dim' && s.refs?.length ? { ...s, points: liveDimPoints(m, d, s) } : s;
}

/** Položka s kótou, jejíž uložené body = živé (před kopií, aby kopie měřila, co bylo vidět). */
export function bakeDim(m: Model, d: DraftItem): DraftItem {
  const s = d.shape;
  return s.kind === 'dim' && s.refs?.length ? { ...d, shape: { ...s, points: liveDimPoints(m, d, s) } } : d;
}

/**
 * Kopie kót přepojené na kopie kótovaných položek (`map` originál → kopie); kóta zkopírovaná bez kótovaného
 * se odpojí a měří své body (Revit / AutoCAD: kóta bez reference je samostatná).
 */
export function relinkCopies(copies: readonly DraftItem[], map: ReadonlyMap<string, string>): DraftItem[] {
  return copies.map((c) => {
    const s = c.shape;
    if (s.kind !== 'dim' || !s.refs?.length) return c;
    const all = s.refs.every((r) => !('draftId' in r) || map.has(r.draftId));
    if (!all) {
      const { refs: _drop, ...rest } = s;
      return { ...c, shape: rest };
    }
    const refs = s.refs.map((r) => ('draftId' in r ? { ...r, draftId: map.get(r.draftId) as string } : r));
    return { ...c, shape: { ...s, refs } };
  });
}

/** Model, ve kterém se kóty navázané na mazané položky `ids` odpojí a zůstanou, kde byly (AutoCAD). */
export function detachDims(m: Model, ids: readonly string[]): Model {
  const gone = new Set(ids);
  let drafts = m.drafts;
  for (const d of Object.values(m.drafts)) {
    const s = d.shape;
    if (s.kind !== 'dim' || gone.has(d.id) || !s.refs?.some((r) => 'draftId' in r && gone.has(r.draftId)))
      continue;
    const { refs: _drop, ...rest } = s;
    drafts = { ...drafts, [d.id]: { ...d, shape: { ...rest, points: liveDimPoints(m, d, s) } } };
  }
  return drafts === m.drafts ? m : { ...m, drafts };
}
