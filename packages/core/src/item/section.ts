// Předmět v řezu a pohledu (návrh volného nábytku 4.2, STAV-predmety 5): kreslí se značkou zepředu nebo z boku
// podle natočení k rovině pohledu – zezadu a z druhého boku zrcadlově (průmět soustavy předmětu na osu u to
// udělá sám). Šikmo natočený předmět dostane bližší z obou značek (Rozhodl Code 1). Protnutý rovinou řezu se
// kreslí také pohledem – nábytek se neřeže (návrh 4.2). Podrobnost a pera jako v půdorysu. Mimo svislý rozsah
// pohledu a za stěnou (occlusion.ts) se nekreslí.
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState, detailOf } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { at } from '../cabinet/section.ts';
import { allItems, itemFacts, itemLine } from './draw-view.ts';
import { itemFrame, itemShape, itemToPlan } from './frame.ts';
import { itemHidden } from './occlusion.ts';
import type { Item } from './types.ts';

const dot = (a: { x: number; y: number }, b: { x: number; y: number }) => a.x * b.x + a.y * b.y;

/** Je předmět v rozsahu pohledu: před rovinou, do hloubky pohledu a v délce čáry řezu (u 0 … length)? */
function inView(f: SectionFrame, corners: readonly { x: number; y: number }[]): boolean {
  const pts = corners.map((p) => at(f, p));
  const ds = pts.map((p) => p.d);
  const us = pts.map((p) => p.u);
  const deep = Math.max(...ds) >= -0.5 && Math.min(...ds) <= f.depth;
  return deep && Math.max(...us) > 0.5 && Math.min(...us) < f.length - 0.5;
}

export function drawItemSection(m: Model, it: Item, s: Section, f: SectionFrame): Primitive[] {
  const shape = itemShape(m, it);
  if (!shape) return [];
  const g = resolveGraphics(m.display, s, itemFacts(m, it));
  if (!g.effect.visible) return [];
  const fr = itemFrame(m, it, shape.width);
  const corners = [
    itemToPlan(fr, 0, 0),
    itemToPlan(fr, shape.width, 0),
    itemToPlan(fr, shape.width, shape.depth),
    itemToPlan(fr, 0, shape.depth),
  ];
  if (!inView(f, corners)) return [];
  const z0 = fr.z0;
  if (s.range && (z0 + shape.height <= s.range.bottom || z0 >= s.range.top)) return [];
  if (itemHidden(m, it.storeyId, f, corners)) return [];
  const side = Math.abs(dot(fr.ex, f.look)) > Math.abs(dot(fr.ey, f.look));
  const detail = detailOf(m.display, s);
  // Značka zepředu: x po šířce v rovině zad; z boku: x od zad k čelu v ose předmětu.
  const plan = (x: number) => (side ? itemToPlan(fr, shape.width / 2, x) : itemToPlan(fr, x, 0));
  const lines = (side ? shape.side : shape.front)[detail];
  return lines.flatMap((l) => itemLine(l, g, it.id, (p) => ({ x: at(f, plan(p.x)).u, y: fr.z0 + p.y })));
}

/** Předměty v řezu / pohledu: vrstva Nábytek, skrytí v pohledu, hlavní varianta. */
export function drawItemsSection(m: Model, s: Section, f: SectionFrame): Primitive[] {
  if (!categoryState(m.display, s, 'furniture').visible) return [];
  return allItems(m)
    .filter((it) => it.variant.kind === 'main' && viewShows(m, s, it.id))
    .flatMap((it) => drawItemSection(m, it, s, f));
}
