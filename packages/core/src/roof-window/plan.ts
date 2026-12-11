// Střešní okno v půdorysu podkroví (návrh střešních oken 3.3, Rozhodl Code 6; skripta VŠB podle ČSN 01 3420):
// průmět rámu (horní líc) čarou nad rovinou řezu, úhlopříčky tenkou čarou téhož typu a popis pod oknem
// směrem k okapu – označení, rozměr rámu a výška spodní hrany (SH). Pera, typy čar a barva z funkce grafiky.
import { readableAngle } from '../dimension/layout-text.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { add, mul, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { PaperSizes } from '../style/types.ts';
import { roofPoint, roofWindowFrame, roofWindowType } from './frame.ts';

/** Mezera mezi rámem a popisem na papíře (mm). */
const GAP = 2;

/** Rohy rámu v horním líci promítnuté do půdorysu (proti směru hodin). */
export function roofWindowPlanFrame(model: Model, o: SlabOpening): Vec2[] | null {
  const f = roofWindowFrame(model, o);
  const p = o.roofPlace;
  if (!f || !p) return null;
  const j = f.joint;
  const [s0, s1] = [p.s - p.width / 2 + j, p.s + p.width / 2 - j];
  const [t0, t1] = [p.t + j, p.t + p.height - j];
  return [
    [s0, t0],
    [s1, t0],
    [s1, t1],
    [s0, t1],
  ].map(([s, t]) => {
    const q = roofPoint(f, s as number, t as number, f.wTop);
    return { x: q.x, y: q.y };
  });
}

/** Řádky popisu: označení, kód rozměru, výška spodní hrany. */
function labelLines(model: Model, o: SlabOpening): string[] {
  const code = roofWindowType(model, o)?.roof?.code;
  return [o.fill?.tag ?? '', code ?? '', `SH ${Math.round(o.roofPlace?.sill ?? 0)}`].filter(Boolean);
}

export function drawRoofWindowPlan(
  model: Model,
  o: SlabOpening,
  gr: ElementGraphics,
  opt: { readonly scale: number; readonly sizes: PaperSizes },
): Primitive[] {
  if (!gr.effect.visible) return [];
  const rect = roofWindowPlanFrame(model, o);
  const f = roofWindowFrame(model, o);
  if (!rect || !f) return [];
  const out: Primitive[] = [];
  const source = { elementId: o.id, role: 'střešní okno' };
  const plan = gr.item('roofWindow.plan');
  if (plan) out.push({ kind: 'line', points: rect, closed: true, stroke: plan.stroke, source });
  const diag = gr.item('roofWindow.diagonals');
  if (diag)
    for (const [a, b] of [
      [0, 2],
      [1, 3],
    ] as const)
      out.push({
        kind: 'line',
        points: [rect[a] as Vec2, rect[b] as Vec2],
        closed: false,
        stroke: diag.stroke,
        source,
      });
  if (gr.item('roofWindow.label')) {
    const h = opt.sizes.labelText;
    const down = { x: -f.edge.n.x, y: -f.edge.n.y };
    const mid = mul(add(rect[0] as Vec2, rect[1] as Vec2), 0.5);
    const angle = readableAngle(f.edge.d);
    labelLines(model, o).forEach((text, i) => {
      const at = add(mid, mul(down, (GAP + h * (0.7 + 1.4 * i)) * opt.scale));
      out.push({ kind: 'text', at, text, heightMm: h, angle, color: gr.effect.lineColor, source });
    });
  }
  return out;
}
