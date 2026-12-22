// Pera, barvy a výplně 3D pohledu na výkrese (základy 11, 32): vždy z funkce grafiky prvku. Vnitřní hrany kreslí pero
// pohledu (jako fasáda), řezná plocha pero řezu, vrstvy pero vrstev; obrys proti pozadí je o pero slabší než řez.
import type { Stroke } from '../drawing/primitives.ts';
import type { LineClass } from '../hidden-lines/types.ts';
import type { Id } from '../ids/index.ts';
import { FILL_TO_WHITE, materialFill, mixColor } from '../material/colors.ts';
import type { Model } from '../model/types.ts';
import { ownGraphicFacts } from '../rules/graphic-facts.ts';
import { itemOf } from '../rules/items.ts';
import type { Solid } from '../solids-3d/solids.ts';
import { annotationFacts } from '../section/facts.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { View3d } from '../view-3d/types.ts';

export type Strokes = Readonly<Record<LineClass, Stroke>>;

const outlinePen = (e: ResolvedEffect) => Math.max(e.projectionPen + 1, e.cutPen - 1);

function strokesOf(e: ResolvedEffect): Strokes {
  const line = (pen: number): Stroke => ({ pen, color: e.lineColor, lineType: e.lineType });
  return {
    inner: line(e.projectionPen),
    outline: line(outlinePen(e)),
    cut: line(e.cutPen),
    layer: line(e.layerPen),
  };
}

export interface ElementLook {
  readonly effect: ResolvedEffect;
  readonly strokes: Strokes;
}

/** Grafika prvků pohledu, každý se ptá jednou. */
export function looks(m: Model, v: View3d): (id: Id) => ElementLook {
  const done = new Map<Id, ElementLook>();
  return (id) => {
    const old = done.get(id);
    if (old) return old;
    const it = itemOf(m, id);
    const facts = (it && ownGraphicFacts(m, it)) ?? annotationFacts(id, 'symbol');
    const { effect } = resolveGraphics(m.display, v, facts);
    const look = { effect, strokes: strokesOf(effect) };
    done.set(id, look);
    return look;
  };
}

/** Výplň řezné plochy: z grafiky prvku, jinak z materiálu (stejná jako v řezu a půdorysu). */
export function cutFill(m: Model, s: Solid, e: ResolvedEffect): string {
  const mat = s.materialId ? m.materials[s.materialId] : undefined;
  return e.fillColor ?? (mat ? materialFill(mat) : mixColor(s.color, 255, FILL_TO_WHITE));
}

const channel = (c: string, i: number) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16);

/** Barva `under` (null = papír) viděná přes průhlednou plochu `color` s krytím `opacity`. */
export function seenThrough(color: string, opacity: number, under: string | null): string {
  if (!under) return mixColor(color, 255, 1 - opacity);
  const hex = [0, 1, 2].map((i) =>
    Math.round(channel(under, i) * (1 - opacity) + channel(color, i) * opacity)
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${hex.join('')}`;
}
