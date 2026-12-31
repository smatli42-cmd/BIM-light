// Úrovně podlaží v řezu a pohledu jako pomocné značky (pokyn uživatele 2026-12-19, vzor Revit Levels): modrá
// čárkovaná čára přes kresbu a na obou koncích šipka s odkazovou čarou, název a výška. Do kresby (tisk, PDF,
// výkresy) nepatří – kreslí je jen okno řezu podle této geometrie. Konce jdou táhnout do stran (každý zvlášť,
// section.setStoreyLevelExtent), tažení výšky a přepsání výšky = storey.update, stejně jako AI.
import { maxOf, minOf } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { elevationText } from '../level-dim/value.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { fullDrawing } from '../line-hide/apply.ts';
import { drawSection } from './draw.ts';
import { annotationFacts } from './facts.ts';

/** Přesah automatické čáry úrovně za kresbu na každé straně (mm na papíře). */
export const LEVEL_OVERHANG = 6;

export interface StoreyLevel {
  readonly storeyId: Id;
  readonly name: string;
  /** Úroveň podlaží (mm nad ±0,000) = výška čáry na výkrese. */
  readonly z: number;
  /** Výška jako text u značky („+3,000“, „±0,000“). */
  readonly value: string;
  /** Začátek a konec čáry po výkrese (mm modelu); u obou je značka. */
  readonly x0: number;
  readonly x1: number;
  /** Konec posunutý ručně (true) nebo automaticky kousek za kresbou (false). */
  readonly custom: { readonly left: boolean; readonly right: boolean };
}

/** Vodorovný rozsah kresby řezu (mm modelu) bez textů; null = prázdná kresba. */
function drawingSpan(model: Model, sectionId: Id): { u0: number; u1: number } | null {
  const xs = fullDrawing(drawSection(model, sectionId)).primitives.flatMap((p) =>
    p.kind === 'line' ? p.points.map((q) => q.x) : p.kind === 'text' ? [] : p.polygon.map((q) => q.x),
  );
  return xs.length ? { u0: minOf(xs), u1: maxOf(xs) } : null;
}

/**
 * Úrovně podlaží, které okno řezu ukazuje (v rozsahu výšky řezu, od nejnižší). Prázdné, když je položka
 * kresby „Úrovně podlaží v řezu“ (section.levelLine) ve stylu pohledu vypnutá.
 */
export function sectionStoreyLevels(model: Model, sectionId: Id): StoreyLevel[] {
  const s = model.sections[sectionId];
  // Výkres kusu nábytku úrovně podlaží nemá, výšky jsou od jeho spodku.
  if (!s || s.piece) return [];
  const g = resolveGraphics(model.display, s, annotationFacts(s.id, 'dimension'));
  if (!g.item('section.levelLine')) return [];
  const span = drawingSpan(model, sectionId) ?? { u0: 0, u1: 0 };
  const over = LEVEL_OVERHANG * s.scale;
  const r = s.range;
  return Object.values(model.storeys)
    .filter((st) => !r || (st.elevation >= r.bottom - 1e-6 && st.elevation <= r.top + 1e-6))
    .sort((a, b) => a.elevation - b.elevation)
    .map((st) => {
      const e = s.storeyLevelExtents?.[st.id];
      return {
        storeyId: st.id,
        name: st.name,
        z: st.elevation,
        value: elevationText(st.elevation),
        x0: e?.left ?? span.u0 - over,
        x1: e?.right ?? span.u1 + over,
        custom: { left: e?.left !== undefined, right: e?.right !== undefined },
      };
    });
}
