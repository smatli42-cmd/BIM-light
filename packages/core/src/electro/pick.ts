// Výběr elektro prvku klikem v půdorysu (návrh elektro K2, 3.4; E2a): klik do značky (kruh kolem středu
// značky o velikosti značky na papíře). Jen prvky podlaží pohledu, hlavní model, viditelné a vybíratelné.
import { drawnFixture, fixturesAt } from '../ceiling-fixture/draw-plan.ts';
import { add, mul, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { isSelectable } from '../view/selectable.ts';
import type { GraphicView, View } from '../view/types.ts';
import { electroFrame, symbolFrame } from './place.ts';
import { electroLookIn, electroSymbolSize } from './look.ts';
import type { ElectroElement } from './types.ts';

/** Pohled, ve kterém značka leží: velikost z jeho stylu, měřítko. */
type PlanScale = GraphicView & { readonly scale: number };

/** Střed značky a její poloměr v mm modelu; null = hostitel chybí. */
export function electroSymbolDisc(m: Model, el: ElectroElement, view: PlanScale) {
  const { scale } = view;
  const base = electroFrame(m, el);
  if (!base) return null;
  const unit = electroSymbolSize(m, view, el) * scale;
  const f = symbolFrame(base, el, scale);
  const center = el.host.kind === 'wall' ? add(f.origin, mul(f.ey, unit / 2)) : f.origin;
  return { center, radius: unit * 0.75 };
}

/** Elektro prvky pod bodem `p` (nejbližší první); `tol` = přídavek v mm modelu. */
export function electroAt(m: Model, view: View, p: Vec2, tol: number): Id[] {
  const hits = fixturesAt(m, view, p, tol).filter((h) => isSelectable(m, view, h.id));
  for (const el of Object.values(m.electroElements)) {
    if (el.storeyId !== view.storeyId || el.variant.kind !== 'main') continue;
    // Zařízení nakreslené s podhledem má vlastní obrys (podhledy P7).
    if (!isSelectable(m, view, el.id) || drawnFixture(m, view, el.id)) continue;
    if (m.electroTypes[el.typeId]?.family === 'ceiling') continue;
    if (!electroLookIn(m, view, el).symbol) continue; // skrytá značka nebere klik
    const disc = electroSymbolDisc(m, el, view);
    if (!disc) continue;
    const d = Math.hypot(disc.center.x - p.x, disc.center.y - p.y);
    if (d <= disc.radius + tol) hits.push({ id: el.id, d });
  }
  return hits.sort((a, b) => a.d - b.d).map((h) => h.id);
}

/** Obrys značky pro zvýraznění výběru (kruh jako oblast kliku, 16 bodů); hostitel chybí = []. */
export function electroOutline(m: Model, el: ElectroElement, view: View): Vec2[] {
  const own = drawnFixture(m, view, el.id);
  if (own) return own;
  const disc = electroSymbolDisc(m, el, view);
  if (!disc) return [];
  return Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * 2 * Math.PI;
    return { x: disc.center.x + disc.radius * Math.cos(a), y: disc.center.y + disc.radius * Math.sin(a) };
  });
}
