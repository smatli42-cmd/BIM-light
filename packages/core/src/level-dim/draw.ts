// Výškové kóty řezu v kresbě řezu (ČSN 01 3420): praporek na úrovni, kterou kóta odkazuje (přepočítá se
// z modelu), v poloze `at` po výkrese. Viditelnost podle skupiny anotací (základ 28), vzhled z položek kresby
// `levelDim.*` (look.ts), výplň trojúhelníku: absolutní kóta, terén, nebo volba „vždy plný“.
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { annotationFacts } from '../section/facts.ts';
import type { Section } from '../section/types.ts';
import { annotationState } from '../view/effective.ts';
import { levelLookIn, levelLookShown, type LevelLook } from './look.ts';
import { drawLevelSymbol } from './symbol.ts';
import { levelDimX } from './opening.ts';
import { openingDimOptions } from '../dimension/opening-text.ts';
import { ARROW_RISE, type LevelDimension } from './types.ts';
import { absoluteText, elevationText, levelZ } from './value.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import { viewShows } from '../view/hidden.ts';
import { sectionRefShown } from '../view/ref-shown.ts';
import { terrainMarkText } from './terrain-section.ts';

/** Text výškové kóty v řezu: „+2,750“, absolutně „250,850 m n. m.“, kóta terénu „UT=-0,150“ (popisky stylu). */
export function levelDimText(
  model: Model,
  s: Section,
  d: LevelDimension,
  z: number,
  look = levelDimLook(model, s, d),
): string {
  if (d.ref.kind === 'terrainMark') return terrainMarkText(model, look, d.ref.which, z, d.absolute);
  if (d.ref.kind === 'ground') return terrainMarkText(model, look, 'rt', z, d.absolute);
  return d.absolute ? absoluteText(model, z, look.format) : elevationText(z, look.format);
}

const TERRAIN_REFS: readonly string[] = ['terrain', 'terrainMark', 'ground'];

/** Vzhled kóty z položek kresby v řezu nebo pohledu. */
export const levelDimLook = (model: Model, s: Section, d: LevelDimension): LevelLook =>
  levelLookIn(
    model.display,
    s,
    annotationFacts(d.id, 'dimension', { kind: 'levelDim' }, d.annotationLayerId),
  );

/** Výšková kóta jako značka (bod, text, výplň); null = odkaz už neplatí. */
export function levelDimSymbol(
  model: Model,
  s: Section,
  d: LevelDimension,
  look = levelDimLook(model, s, d),
) {
  const x = levelDimX(model, s, d);
  const z = x === null ? null : levelZ(model, d.ref, { s, u: x });
  if (z === null || x === null) return null;
  // ČSN 01 3420 (rozhodnutí uživatele): relativní prázdná, absolutní a terén plné.
  const filled = d.absolute || TERRAIN_REFS.includes(d.ref.kind) || look.filled;
  const text = levelDimText(model, s, d, z, look);
  const arrow =
    d.marker === 'arrow' ? { marker: d.marker, side: d.side ?? 'right', rise: d.rise ?? ARROW_RISE } : {};
  return { x, z, text, below: d.below, filled, ...arrow };
}

/**
 * Vzhled kóty, která je v řezu vidět; null = nekreslí se (skupina anotací, skrytý terén nebo výšky otvorů, žádná
 * část). Jedna odpověď pro kresbu i zásah myší.
 */
export function shownLevelLook(model: Model, s: Section, d: LevelDimension): LevelLook | null {
  if (d.sectionId !== s.id || !viewShows(model, s, d.id)) return null;
  if (!annotationState(model.display, s, { kind: 'levelDim' }, d.annotationLayerId).visible) return null;
  // Výškové kóty otvorů jsou položka stylu (Studie ne, Projekt ano; Rozhodl Code okna 23).
  if (d.ref.kind === 'opening' && !openingDimOptions(model.display, s).levels) return null;
  if (!sectionRefShown(model, s, d.ref)) return null;
  const look = levelDimLook(model, s, d);
  return levelLookShown(look, TERRAIN_REFS.includes(d.ref.kind)) ? look : null;
}

export function drawLevelDims(model: Model, s: Section, log?: SkipLog): Primitive[] {
  return Object.values(model.levelDims ?? {}).flatMap(
    each(log, 'levelDim', (d) => {
      const look = shownLevelLook(model, s, d);
      const sym = look && levelDimSymbol(model, s, d, look);
      return sym ? drawLevelSymbol(sym, look, s.scale, { dimensionId: d.id, role: 'výšková kóta' }) : [];
    }),
  );
}
