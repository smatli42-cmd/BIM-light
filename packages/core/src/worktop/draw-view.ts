// Pracovní deska v kresbě půdorysu (E4e): pohled shora jako skříň (rovina řezu ji neřeže – STAV-nabytek
// Rozhodl Code 3), obrys, výřezy a spoje mezi kusy; vrstva Nábytek, skrytí v pohledu, funkce grafiky.
import { cutoutHoles } from '../cutout/outline.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { variantKey, type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import type { View } from '../view/types.ts';
import { allWorktops, worktopGeometry } from './geometry.ts';
import type { Worktop } from './types.ts';

export function worktopFacts(w: Worktop): ElementFacts {
  return {
    id: w.id,
    category: w.category,
    kind: 'worktop',
    discipline: w.discipline,
    status: w.status,
    variant: variantKey(w.variant),
    typeId: '',
    materialIds: w.materialId ? [w.materialId] : [],
    // Ve stromu vrstev patří pod Skříně na míru (deska je součást kuchyňské sestavy skříní).
    layer: { kind: 'cabinet', category: w.category },
  };
}

/** Primitiva desky v půdorysu: obrysy (i výřezů) a spoje (hranice sousedních kusů). */
export function drawWorktopPlan(m: Model, w: Worktop, gx: ElementGraphics): Primitive[] {
  const g = worktopGeometry(m, w);
  if (!g || !gx.effect.visible) return [];
  const out: Primitive[] = [];
  const outline = gx.item('worktop.outline')?.stroke;
  if (outline)
    for (const p of g.outline)
      for (const ring of [p.outer, ...p.holes])
        out.push({
          kind: 'line',
          points: [...ring],
          closed: true,
          stroke: outline,
          source: { elementId: w.id, role: 'obrys desky' },
        });
  if (outline)
    for (const points of cutoutHoles(w.cutouts))
      out.push({
        kind: 'line',
        points,
        closed: true,
        stroke: outline,
        source: { elementId: w.id, role: 'výřez desky' },
      });
  const joint = gx.item('worktop.joints')?.stroke;
  if (joint)
    for (const j of g.joints)
      out.push({
        kind: 'line',
        points: [j.a, j.b],
        closed: false,
        stroke: joint,
        source: { elementId: w.id, role: 'spoj desky' },
      });
  return out;
}

export function drawWorktops(m: Model, view: View, log?: SkipLog): Primitive[] {
  if (!subjectState(m.display, view, { kind: 'cabinet', category: 'furniture' }).visible) return [];
  return allWorktops(m)
    .filter((w) => w.storeyId === view.storeyId && w.variant.kind === 'main' && viewShows(m, view, w.id))
    .flatMap(
      each(log, 'worktop', (w) => drawWorktopPlan(m, w, resolveGraphics(m.display, view, worktopFacts(w)))),
    );
}
