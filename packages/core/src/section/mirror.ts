// Řez obrácený na téže čáře (pohled z druhé strany) je zrcadlový výkres: všechno, co se v něm ukládá v poloze po výkrese,
// se překlopí s ním, aby dál sedělo k domu – 2D kresba, značky, kóty, popisy skladby, posunuté popisky, skryté čáry,
// konce úrovní i ořez na listu. Texty zůstanou čitelné, jen se zarovnají z druhé strany (Revit: zrcadlení projektu).
import type { CompositionTag } from '../composition-tag/types.ts';
import { mapShape } from '../drafting/transform.ts';
import type { DraftDimRef, DraftItem, DraftShape } from '../drafting/types.ts';
import { dist, dot, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { LevelDimension } from '../level-dim/types.ts';
import type { Model } from '../model/types.ts';
import { isAlong } from '../section-dim/along.ts';
import type { SectionDimension, SectionDimRef } from '../section-dim/types.ts';
import type { SheetDrawing } from '../sheet/types.ts';
import type { SymbolInstance } from '../symbol/types.ts';
import { sectionFrame } from './frame.ts';
import { mapOwn, relativeLevel } from './own.ts';
import type { Section, StoreyLevelExtent } from './types.ts';

/** Zrcadlení výkresu: nová poloha po výkrese a zda je kresba oblouk (překlopením se prohodí jeho konce). */
interface Mirror {
  readonly x: (u: number) => number;
  readonly p: (p: Vec2) => Vec2;
  readonly isArc: (draftId: Id) => boolean;
}

/** Číslo bez šumu odčítání; skutečná desetinná místa zůstanou, takže dvojí otočení vrátí původní polohu. */
function tidy(v: number): number {
  const round = Math.round(v * 1e6) / 1e6 + 0;
  return Math.abs(round - v) < 1e-9 ? round : v;
}

const swapped = <T extends string>(v: T): T => (v === 'left' ? 'right' : v === 'right' ? 'left' : v) as T;

/** Součet staré a nové polohy po výkrese; null = řez se na téže čáře neobrátil. */
function mirrorSum(was: Section, now: Section): number | null {
  const [a, b] = [sectionFrame(was), sectionFrame(now)];
  const v = sub(a.origin, b.origin);
  if (dist(a.right, mul(b.right, -1)) > 1e-6 || Math.abs(dot(v, b.look)) > 1e-6) return null;
  return tidy(dot(v, b.right));
}

/** Bod kresby podle pořadí: oblouk po překlopení začíná tam, kde končil. */
const vertexIn = (k: Mirror, draftId: Id, vertex: number) =>
  vertex < 2 && k.isArc(draftId) ? 1 - vertex : vertex;

const dimRef = (r: DraftDimRef, k: Mirror): DraftDimRef =>
  'vertex' in r ? { ...r, vertex: vertexIn(k, r.draftId, r.vertex) } : r;

function mirroredShape(s: DraftShape, k: Mirror): DraftShape {
  const out = mapShape(s, k.p, true);
  // Úhly přímo, ne z bodů: dvojí otočení je vrátí beze zbytku.
  if (s.kind === 'arc')
    return { ...s, center: k.p(s.center), start: tidy(Math.PI - s.end), end: tidy(Math.PI - s.start) };
  if (out.kind === 'dim') return out.refs ? { ...out, refs: out.refs.map((r) => dimRef(r, k)) } : out;
  if (out.kind !== 'text' || out.align === 'center') return out;
  // Text stojí na témže místě u domu: co šlo od bodu doprava, jde teď doleva.
  const { align, ...rest } = out;
  return align === 'right' ? rest : { ...rest, align: 'right' };
}

const mirroredDraft = (d: DraftItem, k: Mirror): DraftItem => ({ ...d, shape: mirroredShape(d.shape, k) });

const mirroredSymbol = (s: SymbolInstance, k: Mirror): SymbolInstance => ({
  ...{ ...s, at: k.p(s.at), mirrorH: !s.mirrorH },
  angleDeg: (360 - s.angleDeg) % 360,
});

function sectionRef(r: SectionDimRef, k: Mirror): SectionDimRef {
  if (r.kind === 'layer') return r.spot ? { ...r, spot: k.p(r.spot) } : r;
  if (r.kind === 'draft') return { ...r, vertex: vertexIn(k, r.draftId, r.vertex) };
  if (r.kind !== 'side') return r;
  if (r.side === 'draft') return { ...r, vertex: vertexIn(k, r.elementId, r.vertex ?? 0) };
  return { ...r, side: swapped(r.side) };
}

const mirroredDim = (d: SectionDimension, k: Mirror): SectionDimension => ({
  ...{ ...d, a: sectionRef(d.a, k), b: sectionRef(d.b, k) },
  // Kóta podél šikminy má odsazení od svého prvku, ne polohu po výkrese.
  offset: d.orientation === 'horizontal' || isAlong(d) ? d.offset : k.x(d.offset),
  ...(d.textShift && d.orientation !== 'vertical' && { textShift: -d.textShift }),
});

function mirroredLevel(d: LevelDimension, k: Mirror): LevelDimension {
  const { ref } = d;
  return {
    ...d,
    at: relativeLevel(ref) ? -d.at : k.x(d.at),
    ...(ref.kind === 'draft' && { ref: { ...ref, vertex: vertexIn(k, ref.draftId, ref.vertex) } }),
    ...(d.marker === 'arrow' && { side: swapped(d.side ?? 'right') }),
  };
}

const mirroredTag = (t: CompositionTag): CompositionTag => ({
  ...{ ...t, side: swapped(t.side), align: swapped(t.align) },
  anchor: { ...t.anchor, s: tidy(1 - t.anchor.s) },
  leader: t.leader.map((p) => ({ x: -p.x, y: p.y })),
});

function extent(e: StoreyLevelExtent, k: Mirror): StoreyLevelExtent {
  return {
    ...(e.right !== undefined && { left: k.x(e.right) }),
    ...(e.left !== undefined && { right: k.x(e.left) }),
  };
}

const mapValues = <T, R>(rec: Readonly<Record<string, T>>, f: (x: T) => R): Record<string, R> =>
  Object.fromEntries(Object.entries(rec).map(([id, x]) => [id, f(x)]));

/** Co si po výkrese pamatuje sám řez. */
function mirroredSection(s: Section, k: Mirror): Section {
  const { labelOffsets, hiddenLines, storeyLevelExtents } = s;
  return {
    ...s,
    ...(labelOffsets && {
      labelOffsets: mapValues(labelOffsets, (o) =>
        mapValues(o as Record<string, Vec2>, (p) => ({ x: -p.x, y: p.y })),
      ),
    }),
    ...(hiddenLines && {
      hiddenLines: hiddenLines.map((l) => ({
        ...l,
        parts: l.parts.map((p) => ({ ...p, points: p.points.map(k.p) })),
      })),
    }),
    ...(storeyLevelExtents && { storeyLevelExtents: mapValues(storeyLevelExtents, (e) => extent(e, k)) }),
  };
}

/** Kresba řezu na listu: stejný kus domu na stejném místě papíru. */
function mirroredDrawing(d: SheetDrawing, k: Mirror): SheetDrawing {
  const { crop, anchor } = d;
  if (!crop) return { ...d, anchor: k.p(anchor) };
  const [x0, x1] = [k.x(crop.max.x), k.x(crop.min.x)];
  return {
    ...d,
    crop: { min: { x: x0, y: crop.min.y }, max: { x: x1, y: crop.max.y } },
    anchor: { x: tidy(anchor.x - crop.min.x + x0), y: anchor.y },
  };
}

/** Model s výkresem řezu překlopeným podle nového směru; řez, který se neobrátil, model nemění. */
export function mirrorAnnotations(m: Model, was: Section, now: Section): Model {
  const sum = mirrorSum(was, now);
  if (sum === null) return m;
  const x = (u: number) => tidy(sum - u);
  const k: Mirror = {
    x,
    p: (q) => ({ x: x(q.x), y: q.y }),
    isArc: (id) => m.drafts[id]?.shape.kind === 'arc',
  };
  const mine = (o: { readonly kind: string; readonly sectionId?: Id }) =>
    o.kind === 'section' && o.sectionId === now.id;
  const own = (x: { readonly sectionId: Id }) => x.sectionId === now.id;
  const placed = (d: SheetDrawing) => d.source.kind === 'section' && d.source.id === now.id;
  return {
    ...m,
    sections: { ...m.sections, [now.id]: mirroredSection(now, k) },
    drafts: mapOwn(
      m.drafts,
      (d) => mine(d.owner),
      (d) => mirroredDraft(d, k),
    ),
    symbols: mapOwn(
      m.symbols,
      (s) => mine(s.owner),
      (s) => mirroredSymbol(s, k),
    ),
    levelDims: mapOwn(m.levelDims, own, (d) => mirroredLevel(d, k)),
    sectionDims: mapOwn(m.sectionDims, own, (d) => mirroredDim(d, k)),
    compositionTags: mapOwn(m.compositionTags, own, mirroredTag),
    sheets: mapOwn(
      m.sheets,
      (s) => s.drawings.some(placed),
      (s) => ({ ...s, drawings: s.drawings.map((d) => (placed(d) ? mirroredDrawing(d, k) : d)) }),
    ),
  };
}
