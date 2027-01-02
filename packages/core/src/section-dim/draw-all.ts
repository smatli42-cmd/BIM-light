// Délkové kóty řezu v jeho kresbě a jedna kóta pro myš. Čísla řady po vrstvách (12,5 – 40 – 160) by se v malém měřítku
// kryla: ustoupí stejnou funkcí jako generované řetězy (spread.ts). Ostatní kóty mají číslo, kde bylo.
import { dimensionLookIn } from '../dimension/look.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { annotationFacts } from '../section/facts.ts';
import type { Section } from '../section/types.ts';
import { annotationState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { sectionRefShown } from '../view/ref-shown.ts';
import { drawSectionDim, sectionDimNumber, type DimLike } from './draw.ts';
import { sectionDimPoints } from './points.ts';
import { sectionRefReach } from './reach.ts';
import { spreadNumbers } from './spread.ts';
import type { SectionDimension } from './types.ts';

const lookOf = (model: Model, s: Section, d: SectionDimension) =>
  dimensionLookIn(
    model.display,
    s,
    annotationFacts(d.id, 'dimension', { kind: 'sectionDim' }, d.annotationLayerId),
  );

/** Kreslí řez kótu? Ano, když ji nic neskrývá a kreslí i oba prvky, na které odkazuje. */
export const sectionDimShown = (model: Model, s: Section, d: SectionDimension): boolean =>
  d.sectionId === s.id &&
  viewShows(model, s, d.id) &&
  annotationState(model.display, s, { kind: 'sectionDim' }, d.annotationLayerId).visible &&
  sectionRefShown(model, s, d.a) &&
  sectionRefShown(model, s, d.b);

const onLayer = (d: SectionDimension) => d.a.kind === 'layer' || d.b.kind === 'layer';
const spreads = new WeakMap<Model, Map<Section, ReadonlyMap<Id, DimLike>>>();

/** Kóty na vrstvy, jejichž číslo ustoupilo sousednímu. */
function spreadOf(model: Model, s: Section): ReadonlyMap<Id, DimLike> {
  const bySection = spreads.get(model) ?? new Map<Section, ReadonlyMap<Id, DimLike>>();
  spreads.set(model, bySection);
  const hit = bySection.get(s);
  if (hit) return hit;
  const list = Object.values(model.sectionDims ?? {}).flatMap((d) => {
    if (!onLayer(d) || d.textShift || !sectionDimShown(model, s, d)) return [];
    const pts = sectionDimPoints(model, s, d);
    return pts ? [{ d, pts }] : [];
  });
  const [first] = list;
  const made = first
    ? spreadNumbers(list, lookOf(model, s, first.d as SectionDimension).set, s.scale, true)
    : new Map<Id, DimLike>();
  bySection.set(s, made);
  return made;
}

/** Kóta s místem čísla, kde se kreslí. */
const placed = (model: Model, s: Section, d: SectionDimension): DimLike =>
  (onLayer(d) && !d.textShift && spreadOf(model, s).get(d.id)) || d;

/** Jedna kóta řezu pro myš: kresba a místo jejího čísla (střed, polovina délky a výšky); null = není vidět. */
export function sectionDimView(model: Model, s: Section, d: SectionDimension) {
  const pts = sectionDimShown(model, s, d) && sectionDimPoints(model, s, d);
  const look = lookOf(model, s, d);
  if (!pts || !look.visible) return null;
  const own = placed(model, s, d);
  const { at, half } = sectionDimNumber(own, pts, look.set, s.scale);
  return {
    pts,
    /** Posun čísla, jak je vidět (i když samo ustoupilo sousednímu). */
    shift: own.textShift ?? 0,
    prims: drawSectionDim(own, pts, look, s.scale),
    at,
    half,
    high: (look.set.textHeight / 2) * s.scale,
  };
}

/** Délkové kóty řezu (skupina anotací, funkce grafiky kategorie kót). */
export function drawSectionDims(model: Model, s: Section, log?: SkipLog): Primitive[] {
  return Object.values(model.sectionDims ?? {}).flatMap(
    each(log, 'sectionDim', (d) => {
      if (!sectionDimShown(model, s, d)) return [];
      const pts = sectionDimPoints(model, s, d);
      const look = lookOf(model, s, d);
      return pts && look.visible
        ? drawSectionDim(placed(model, s, d), pts, look, s.scale, [
            sectionRefReach(model, s, d.a, d.orientation),
            sectionRefReach(model, s, d.b, d.orientation),
          ])
        : [];
    }),
  );
}
