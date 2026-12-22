// Obrys vytaženého dílu v Editoru 2D (PS7, stavy E1 a E2 makety): kresba leží v rovině kolmé k ose vytažení,
// počátek v levém dolním rohu dílu, u směr nahoru je to půdorys s čelem dole (y kusu jde od zad, proto se
// převrací), dopředu pohled zepředu, do strany pohled z boku. Rám = rozměr dílu podle výchozích měr; ostatní díly
// jsou podklad. Kresba je jen pracovní blok – do šablony se uloží body obrysu v mm.
import type { Vec2 } from '../../geometry/index.ts';
import { contourBox } from '../../profile/contour.ts';
import { profileContour } from '../../profile/profile.ts';
import type { Contour } from '../../profile/types.ts';
import type { CustomTemplateDef, Formula, PartAxis, PartDef, PartShape } from '../custom-types.ts';
import type { TemplateEvaluation } from '../evaluate-template.ts';
import { contourOf } from '../shape-context.ts';
import type { TemplateProfiles } from '../shapes.ts';
import { evaluateDraft } from './draft-eval.ts';
import { formulaValue } from './formula-problem.ts';
import { SIZE_OF, type Axis } from './size-expr.ts';
import { templateShapes, VIEW_AXES, type TemplateView } from './view-shapes.ts';

export type ExtrusionShape = Extract<PartShape, { kind: 'extrusion' }>;

export const OUTLINE_VIEW: Readonly<Record<PartAxis, TemplateView>> = { z: 'plan', y: 'front', x: 'side' };

/** Rozměr rámu: jméno míry, když je rozměr dílu přesně jedna míra. */
export interface OutlineSize {
  readonly value: number;
  readonly key?: string;
}

export interface OutlineFrame {
  readonly view: TemplateView;
  readonly w: OutlineSize;
  readonly h: OutlineSize;
  /** Obrysy ostatních dílů v souřadnicích kresby. */
  readonly others: readonly (readonly Vec2[])[];
}

const round = (v: number) => Math.round(v * 100) / 100;

/** Obrys ze zdroje v číslech (míry s výchozí hodnotou), v mm vlastních bodů. */
function numericContour(
  s: ExtrusionShape,
  e: TemplateEvaluation,
  profiles: TemplateProfiles,
): Contour | null {
  if ('profileId' in s.contour) {
    const p = profiles[s.contour.profileId];
    if (!p) return null;
    const { points, bulges } = profileContour(p);
    return { points, bulges };
  }
  if (!('points' in s.contour)) {
    // Obrysová funkce nebo odsazení: hotové body spočítá výpočet tvaru (první kus, i = 0).
    const scope = new Map([...Object.entries(e.values), ['i', 0], ['n', 1]] as const);
    const ring = contourOf(s.contour, 'contour', { path: '', scope, profiles, issues: [] });
    return ring && { points: ring, bulges: ring.map(() => 0) };
  }
  const { bulges } = s.contour;
  const points = s.contour.points.map(([u, v]) => ({
    x: Number(formulaValue(u, e.values)),
    y: Number(formulaValue(v, e.values)),
  }));
  if (points.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null;
  return { points, bulges: points.map((_, i) => bulges?.[i] ?? 0) };
}

/** Poloha a rozměry dílu v rovině obrysu (první kus); díl skrytý podmínkou se spočítá ze vzorců. */
function placeOf(p: PartDef, view: TemplateView, e: TemplateEvaluation, own: Contour | null) {
  const solid = e.solids.find((s) => s.part === p.id);
  const box = own && own.points.length ? contourBox(own) : { x0: 0, y0: 0, x1: 0, y1: 0 };
  const num = (f: Formula | undefined) => {
    const v = f === undefined ? null : formulaValue(f, e.values);
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  };
  const one = (axis: Axis, fallback: number) => ({
    at: num(p[axis]) ?? solid?.[axis] ?? 0,
    size: num(p[SIZE_OF[axis]]) ?? solid?.[SIZE_OF[axis]] ?? fallback,
  });
  const [u, v] = VIEW_AXES[view];
  return { u: one(u, box.x1 - box.x0), v: one(v, box.y1 - box.y0) };
}

const sizeOf = (d: CustomTemplateDef, p: PartDef, axis: Axis, value: number): OutlineSize => {
  const f = p[SIZE_OF[axis]];
  const key = d.params.find((m) => m.key === String(f ?? '').trim())?.key;
  return { value: round(value), ...(key && { key }) };
};

/** Rám kresby obrysu a ostatní díly; null = díl není vytažený obrys. */
export function outlineFrame(
  d: CustomTemplateDef,
  p: PartDef,
  profiles: TemplateProfiles = {},
): OutlineFrame | null {
  if (p.shape.kind !== 'extrusion') return null;
  const e = evaluateDraft(d, {}, profiles);
  const view = OUTLINE_VIEW[p.shape.axis];
  const at = placeOf(p, view, e, numericContour(p.shape, e, profiles));
  const [ua, va] = VIEW_AXES[view];
  const flip = view === 'plan';
  const local = (q: Vec2): Vec2 => ({
    x: q.x - at.u.at,
    y: flip ? at.v.at + at.v.size - q.y : q.y - at.v.at,
  });
  const others = templateShapes(e.solids, view)
    .filter((s) => s.part !== p.id && !s.cut)
    .flatMap((s) => s.polygons.map((g) => g.outer.map(local)));
  return { view, w: sizeOf(d, p, ua, at.u.size), h: sizeOf(d, p, va, at.v.size), others };
}

/** Oblouk p→q s vyboulením b natažený o (su, sv): kratší oblouky přes body skutečné křivky. */
function stretchedArc(p: Vec2, q: Vec2, b: number, scale: (v: Vec2) => Vec2): { p: Vec2; b: number }[] {
  const angle = 4 * Math.atan(b);
  const n = Math.max(1, Math.ceil(Math.abs(angle) / (Math.PI / 8)));
  const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  // Střed oblouku leží na ose tětivy; kladné vyboulení = proti směru hodin.
  const k = (1 - b * b) / (4 * b);
  const c = { x: mid.x - (q.y - p.y) * k, y: mid.y + (q.x - p.x) * k };
  const at = (t: number) => {
    const [cos, sin] = [Math.cos(angle * t), Math.sin(angle * t)];
    const [x, y] = [p.x - c.x, p.y - c.y];
    return scale({ x: c.x + x * cos - y * sin, y: c.y + x * sin + y * cos });
  };
  return Array.from({ length: n }, (_, i) => {
    const [a, m, z] = [at(i / n), at((i + 0.5) / n), at((i + 1) / n)];
    const len = Math.hypot(z.x - a.x, z.y - a.y) || 1;
    const sag = ((z.x - a.x) * (m.y - a.y) - (z.y - a.y) * (m.x - a.x)) / len;
    return { p: a, b: (-2 * sag) / len };
  });
}

/** Obrys natažený do rámu w × h (jako u kusu); při stejném měřítku zůstanou oblouky, jak jsou. */
function stretched(c: Contour, w: number, h: number): Contour {
  const k = contourBox(c);
  const [su, sv] = [w / (k.x1 - k.x0 || 1), h / (k.y1 - k.y0 || 1)];
  const scale = (q: Vec2): Vec2 => ({ x: (q.x - k.x0) * su, y: (q.y - k.y0) * sv });
  if (Math.abs(su - sv) < 1e-6) return { points: c.points.map(scale), bulges: c.bulges };
  const parts = c.points.flatMap((p, i) => {
    const b = c.bulges[i] ?? 0;
    const q = c.points[(i + 1) % c.points.length] ?? p;
    return b ? stretchedArc(p, q, b, scale) : [{ p: scale(p), b: 0 }];
  });
  return { points: parts.map((x) => x.p), bulges: parts.map((x) => x.b) };
}

/** Půdorys: y kusu jde od zad k čelu, kresba má čelo dole – převrátí se i vyboulení. */
const flipped = (c: Contour, h: number): Contour => ({
  points: c.points.map((q) => ({ x: q.x, y: h - q.y })),
  bulges: c.bulges.map((b) => (b ? -b : 0)),
});

const tidy = (c: Contour): Contour => ({
  points: c.points.map((q) => ({ x: round(q.x), y: round(q.y) })),
  bulges: c.bulges.map((b) => Math.round(b * 1e6) / 1e6),
});

/** Obrys dílu, jak vypadá při výchozích mírách, v souřadnicích kresby; null = obrys nejde spočítat. */
export function outlineOfPart(
  d: CustomTemplateDef,
  p: PartDef,
  profiles: TemplateProfiles = {},
): Contour | null {
  const f = outlineFrame(d, p, profiles);
  if (!f || p.shape.kind !== 'extrusion') return null;
  const own = numericContour(p.shape, evaluateDraft(d, {}, profiles), profiles);
  if (!own || own.points.length < 2) return null;
  const c = p.shape.fit === 'stretch' ? stretched(own, f.w.value, f.h.value) : own;
  return tidy(f.view === 'plan' ? flipped(c, f.h.value) : c);
}

/** Tvar dílu s nakresleným obrysem (souřadnice kresby → body dílu). */
export function shapeWithOutline(s: ExtrusionShape, drawn: Contour, f: OutlineFrame): ExtrusionShape {
  const c = tidy(f.view === 'plan' ? flipped(drawn, f.h.value) : drawn);
  const bulged = c.bulges.some((b) => b !== 0);
  return {
    ...s,
    contour: { points: c.points.map((q) => [q.x, q.y] as const), ...(bulged && { bulges: c.bulges }) },
  };
}
