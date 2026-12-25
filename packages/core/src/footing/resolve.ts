// Účinné hodnoty základu: ruční úpravy přes hodnoty ze založení, hostitel (stěna, sloupek) a střed s šířkou nosné
// vrstvy. Šířka se bere z nosné vrstvy, ne ze zateplení (návrh základů 3.3). Nic se neukládá (základ 4).
import type { Beam } from '../beam/types.ts';
import { offsetPath, type Path } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import type {
  Footing,
  FootingAxis,
  FootingLock,
  FootingTop,
  FootingType,
  FootingWidth,
  FoundationRelation,
} from './types.ts';

export const allFootings = (m: Model): Footing[] => Object.values(m.footings ?? {});

/** Označení kusu: vlastní, jinak značka typu. */
export const footingMark = (m: Model, f: Footing): string => f.mark ?? m.footingTypes[f.typeId]?.mark ?? '';

export const foundationRelations = (m: Model): FoundationRelation[] =>
  Object.values(m.relations).filter((r): r is FoundationRelation => r.kind === 'foundation');

/** Stěna nebo sloupek, pod kterým základ stojí; null = samostatný (nebo hostitel chybí). */
export function hostOf(m: Model, f: Footing): Wall | Beam | null {
  if (f.place.on !== 'host') return null;
  const rel = foundationRelations(m).find((r) => r.footingId === f.id);
  const el = rel ? m.elements[rel.hostId] : undefined;
  return el?.category === 'wall' || el?.category === 'beam' ? el : null;
}

export function hostWallOf(m: Model, f: Footing): Wall | null {
  const el = hostOf(m, f);
  return el?.category === 'wall' ? el : null;
}

/** Základ pod stěnou nebo sloupkem, nebo null. */
export function footingUnder(m: Model, hostId: Id): Footing | null {
  const rel = foundationRelations(m).find((r) => r.hostId === hostId);
  return (rel && m.footings[rel.footingId]) || null;
}

export interface FootingValues {
  readonly axis: FootingAxis;
  readonly offset: number;
  /** Patka pod sloupkem: odsazení Y a natočení vůči průřezu sloupku. */
  readonly offsetY: number;
  readonly angle: number;
  readonly width: number | null;
  readonly length: number | null;
  readonly top: FootingTop;
  /** null = patka podle výšky typu. */
  readonly bottom: number | null;
  readonly ends: readonly [number | null, number | null];
  /** Překrytí betonu v odskoku (mm). */
  readonly stepOverlap: number;
}

/** Hodnoty, které platí: ruční úprava, jinak typ a založení. */
export function footingValues(type: FootingType, f: Footing): FootingValues {
  const h = f.manual ?? {};
  return {
    axis: h.axis ?? type.axis,
    offset: h.offset ?? 0,
    offsetY: h.offsetY ?? 0,
    angle: h.angle ?? 0,
    width: h.width ?? null,
    length: h.length ?? null,
    top: h.top ?? f.top,
    bottom: h.bottom ?? f.bottom ?? null,
    ends: h.ends ?? [null, null],
    stepOverlap: h.stepOverlap ?? type.stepOverlap,
  };
}

/** Co je ručně upravené (zámek, základ 16). */
export const footingLocks = (f: Footing): FootingLock[] => Object.keys(f.manual ?? {}) as FootingLock[];

/** Nosná vrstva stěny v příčném řezu: offsety vnější a vnitřní strany od referenční čáry (doleva kladně). */
export function bearingSpan(m: Model, wall: Wall): { outer: number; inner: number } {
  const { layers } = wallSection(m, wall);
  const core = layers.filter((l) => l.layer.function === 'core');
  const use = core.length ? core : layers;
  // Vrstvy jdou od vnitřní (referenční) strany ven.
  return { inner: use[0]?.from ?? 0, outer: use[use.length - 1]?.to ?? 0 };
}

export interface FootingBase {
  /** Čára středu nosné vrstvy (u samostatného pasu jeho vlastní čára). */
  readonly path: Path;
  /** Šířka nosné vrstvy (mm). */
  readonly width: number;
  /** Na které straně čáry je vnější líc: 1 = vlevo, −1 = vpravo. */
  readonly outward: 1 | -1;
}

/** Střed a šířka, ze kterých se počítají části; null = základ nemá pod čím stát. */
export function footingBase(m: Model, f: Footing, wall: Wall | null): FootingBase | null {
  if (f.place.on === 'line')
    return { path: f.place.path, width: f.place.width, outward: f.place.outward ?? 1 };
  if (!wall) return null;
  const { inner, outer } = bearingSpan(m, wall);
  return {
    path: offsetPath(wall.path, (inner + outer) / 2),
    width: Math.abs(outer - inner),
    outward: outer >= inner ? 1 : -1,
  };
}

/** Šířka části podle šířky nosné vrstvy (nejméně `min`). */
export const widthOf = (w: FootingWidth, host: number): number =>
  'fixed' in w ? w.fixed : Math.max(w.min, host + w.left + w.right);

/** Nejširší část typu nad nosnou vrstvou šířky `host`; platí pro ni vlastní šířka kusu. */
export const mainWidth = (t: FootingType, host: number): FootingWidth =>
  t.parts.reduce(
    (best, p) => (widthOf(p.width, host) > widthOf(best, host) ? p.width : best),
    t.parts[0]?.width ?? { fixed: 0 },
  );

/** Skutečná šířka části kusu (mm): vlastní šířka u nejširší části, jinak podle typu a stěny. */
export const ownWidth = (t: FootingType, v: FootingValues, host: number, w: FootingWidth): number =>
  v.width !== null && w === mainWidth(t, host) ? v.width : widthOf(w, host);

/** Pás offsetů části od čáry středu (doleva kladně) podle osy a odsazení. */
export function partSpan(
  w: FootingWidth,
  own: number,
  base: FootingBase,
  v: Pick<FootingValues, 'axis' | 'offset'>,
): { lo: number; hi: number } {
  const half = own / 2;
  // Nesouměrný přesah: `left` a `right` platí vůči vnější straně (vlevo = ven); při nejmenší šířce na střed.
  const skew = 'fixed' in w || own > base.width + w.left + w.right ? 0 : (w.left - w.right) / 2;
  const edge = (base.width - own) / 2;
  const shift = v.axis === 'center' ? skew : v.axis === 'outer' ? edge : -edge;
  const mid = base.outward * (shift + v.offset);
  return { lo: mid - half, hi: mid + half };
}

interface Span {
  readonly lo: number;
  readonly hi: number;
}

/** Okraje horní plochy zkosené části: dolní okraje nikdy nepřesáhnou. */
export function topSpan(low: Span, top: Span): Span {
  const inside = (v: number) => Math.min(low.hi, Math.max(low.lo, v));
  return { lo: inside(top.lo), hi: inside(top.hi) };
}
