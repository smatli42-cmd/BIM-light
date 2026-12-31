// Stínění v půdorysu (návrh venkovních žaluzií, Kresba): obrys kastlíku nad rovinou řezu se zkratkou VŽ, vodicí lišty
// v řezu a lamely spuštěné pod rovinu řezu. Čáry z položek kresby okna; v hrubé podrobnosti nic.
import { readableAngle } from '../../dimension/layout-text.ts';
import type { Primitive } from '../../drawing/primitives.ts';
import { angleOf, sub } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import type { Opening } from '../../opening/types.ts';
import { openingReveal } from '../../reveal/build.ts';
import type { ElementGraphics } from '../../style/graphics.ts';
import type { FillPrefix } from '../fill-items.ts';
import { bodyPoint } from '../place.ts';
import { box, line, type Ctx } from '../plan-marks.ts';
import type { ShadingBox } from './box.ts';
import { railSpans, slatSpan } from './elevation.ts';
import { RAIL_CASE } from './library.ts';
import { blindParts, railDepth } from './parts.ts';
import { shadingSetting } from './setting.ts';
import type { ShadingKind } from './types.ts';

/** Zkratka u kastlíku: venkovní žaluzie, venkovní roleta, venkovní screen. */
const MARKS: Readonly<Record<ShadingKind, string>> = {
  'Z-90': 'VŽ',
  'C-80': 'VŽ',
  'Z-70': 'VŽ',
  roller: 'VR',
  screen: 'VS',
};

/** Mezera zkratky od líce stěny a od konce kastlíku (mm na papíře). */
const GAP = 1;

export interface ShadingPlanOptions {
  readonly scale: number;
  /** Výška roviny řezu nad spodkem otvoru. */
  readonly cutZ: number;
  /** Výška písma popisek projektu (mm na papíře). */
  readonly text: number;
}

/** Zkratka před lícem u konce kastlíku – osa okna patří kroužku s označením. */
function mark(c: Ctx, b: ShadingBox, o: ShadingPlanOptions, color: string): Primitive {
  const text = MARKS[b.values.kind];
  const half = (text.length * o.text * 0.7) / 2;
  const x = b.length[1] - Math.min((GAP + half) * o.scale, (b.length[1] - b.length[0]) / 2);
  const dir = sub(bodyPoint(c.p, c.p.width, 0), bodyPoint(c.p, 0, 0));
  return {
    kind: 'text',
    at: bodyPoint(c.p, x, -(GAP + o.text / 2) * o.scale),
    text,
    heightMm: o.text,
    angle: angleOf(dir) === 0 ? 0 : readableAngle(dir),
    color,
    source: { elementId: c.id, role: 'zkratka stínění' },
  };
}

export function shadingPlan(
  model: Model,
  o: Opening,
  c: Ctx,
  gr: ElementGraphics,
  prefix: FillPrefix,
  opt: ShadingPlanOptions,
): Primitive[] {
  if (!shadingSetting(model, o)) return [];
  const items = {
    box: gr.item(`${prefix}.shadingPlan`),
    blind: gr.item(`${prefix}.shadingBlind`)?.stroke,
    rail: gr.item(`${prefix}.shadingRails`)?.stroke,
  };
  if (!items.box && !items.blind && !items.rail) return [];
  const b = openingReveal(model, o, c.p.wall)?.shading;
  if (!b || !(b.cuts || b.mount === 'exposed')) return [];
  const out: Primitive[] = [];
  if (items.box) {
    // Rovina řezu výš než spodek kastlíku ho řeže: obrys plnou čarou.
    const stroke = opt.cutZ > b.bottom ? c.thin : items.box.stroke;
    out.push(box(c, ...b.length, ...b.depth, 'kastlík stínění', stroke));
    if (items.box.options['mark'] !== false) out.push(mark(c, b, opt, items.box.stroke.color));
  }
  if (opt.cutZ > b.bottom) return out;
  if (items.rail) {
    const half = RAIL_CASE[1] / 2;
    const [v0, v1] = b.values.rails === 'recessed' ? [b.axis - half, b.axis + half] : railDepth(b);
    for (const [x0, x1] of railSpans(b)) out.push(box(c, x0, x1, v0, v1, 'vodicí lišta stínění', items.rail));
  }
  const blind = blindParts(b);
  if (items.blind && blind.bottom < opt.cutZ) {
    const deep = (Math.cos(blind.tilt) * blind.slat) / 2;
    const [x0, x1] = slatSpan(b);
    for (const v of blind.curtain ? [b.axis] : [b.axis - deep, b.axis + deep])
      out.push(
        line(
          c,
          [
            [x0, v],
            [x1, v],
          ],
          'žaluzie v půdorysu',
          items.blind,
        ),
      );
  }
  return out;
}
