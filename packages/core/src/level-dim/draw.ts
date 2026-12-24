// Výškové kóty řezu v kresbě řezu (ČSN 01 3420): praporek na úrovni, kterou kóta odkazuje (přepočítá se
// z modelu), v poloze `at` po výkrese. Viditelnost podle skupiny anotací (základ 28), pero a barva z funkce
// grafiky (kategorie kót), výplň trojúhelníku: absolutní kóta, nebo styl „vždy plné“.
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { annotationFacts } from '../section/facts.ts';
import type { Section } from '../section/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { annotationState, styleOfView } from '../view/effective.ts';
import { drawLevelSymbol } from './symbol.ts';
import { levelDimX } from './opening.ts';
import { openingDimOptions } from '../dimension/opening-text.ts';
import { ARROW_RISE, type LevelDimension } from './types.ts';
import { absoluteText, elevationText, levelZ } from './value.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import { terrainMarkText } from './terrain-section.ts';

/** Text výškové kóty v řezu: „+2,750“, absolutně „250,850 m n. m.“, kóta terénu „UT=-0,150“ (popisky stylu). */
export function levelDimText(model: Model, s: Section, d: LevelDimension, z: number): string {
  if (d.ref.kind === 'terrainMark')
    return terrainMarkText(model, styleOfView(model.display, s), d.ref.which, z, d.absolute);
  if (d.ref.kind === 'ground')
    return terrainMarkText(model, styleOfView(model.display, s), 'rt', z, d.absolute);
  return d.absolute ? absoluteText(model, z) : elevationText(z);
}

/** Výšková kóta jako značka (bod, text, výplň); null = odkaz už neplatí. */
export function levelDimSymbol(model: Model, s: Section, d: LevelDimension) {
  const x = levelDimX(model, s, d);
  const z = x === null ? null : levelZ(model, d.ref, { s, u: x });
  if (z === null || x === null) return null;
  // ČSN 01 3420 (rozhodnutí uživatele): relativní prázdná, absolutní a terén plné.
  const terrain = ['terrain', 'terrainMark', 'ground'].includes(d.ref.kind);
  const filled = d.absolute || terrain || styleOfView(model.display, s).levelMarkFilled === true;
  const text = levelDimText(model, s, d, z);
  const arrow =
    d.marker === 'arrow' ? { marker: d.marker, side: d.side ?? 'right', rise: d.rise ?? ARROW_RISE } : {};
  return { x, z, text, below: d.below, filled, ...arrow };
}

export function drawLevelDims(model: Model, s: Section, log?: SkipLog): Primitive[] {
  // Výškové kóty otvorů jsou položka stylu (Studie ne, Projekt ano; Rozhodl Code okna 23).
  const openings = openingDimOptions(model.display, s).levels;
  return Object.values(model.levelDims ?? {}).flatMap(
    each(log, 'levelDim', (d) => {
      if (
        d.sectionId !== s.id ||
        !annotationState(model.display, s, { kind: 'levelDim' }, d.annotationLayerId).visible
      )
        return [];
      if (d.ref.kind === 'opening' && !openings) return [];
      const sym = levelDimSymbol(model, s, d);
      if (!sym) return [];
      const eff = resolveGraphics(
        model.display,
        s,
        annotationFacts(d.id, 'dimension', { kind: 'levelDim' }, d.annotationLayerId),
      ).effect;
      if (!eff.visible) return [];
      // Barva kót stylu (STAV-interier 4) platí i pro výškové kóty; značka zůstává plnou čarou jako zakončení.
      const color = styleOfView(model.display, s).dimension?.color;
      const g = color ? { ...eff, lineColor: color } : eff;
      return drawLevelSymbol(sym, model.display.paperSizes, s.scale, g, {
        dimensionId: d.id,
        role: 'výšková kóta',
      });
    }),
  );
}
