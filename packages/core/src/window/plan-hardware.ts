// Kování v půdorysu (pokyn uživatele 2026-11-30, podprvek kresby „window.planHardware“): klika / madlo
// u křídla na straně proti závěsům. Dveře: u volného konce otevřeného křídla po obou lících (podle druhu
// kování), okno: klika na vnitřním líci rámu. Pera z funkce grafiky (Ctx), rozměry v mm modelu.
import type { Primitive } from '../drawing/primitives.ts';
import { slides, turnsSideways } from '../panel-grid/types.ts';
import type { ShapedPanel } from './outline.ts';
import { box, line, type Ctx } from './plan-marks.ts';
import { handleAt } from './view-marks.ts';

const ROLE = 'kování';

/** Páka kliky z líce křídla: dřík kolmo, rukojeť zpět k závěsům (otevřené křídlo míří do místnosti). */
function doorLever(c: Ctx, face: number, out: 1 | -1, v: number): Primitive {
  return line(
    c,
    [
      [face, v],
      [face + out * 50, v],
      [face + out * 50, v - 130],
    ],
    ROLE,
  );
}

function door(c: Ctx, sp: ShapedPanel, d1: number): Primitive[] {
  const h = c.p.type.hardware.handle;
  const [a, b] = [sp.rect.x0, sp.rect.x1];
  const hinge = sp.panel.hinge === 'left' ? a : b;
  const dir = sp.panel.hinge === 'left' ? 1 : -1;
  const leaf = c.p.type.door.leaf;
  const v = d1 + (b - a) - 70;
  const inner = doorLever(c, hinge + dir * leaf, dir, v);
  const outerFace = hinge;
  switch (h) {
    case 'lever':
      return [inner, doorLever(c, outerFace, dir === 1 ? -1 : 1, v)];
    case 'knob':
      return [inner, box(c, outerFace - dir * 55, outerFace, v - 28, v + 28, ROLE)];
    case 'pull':
      return [inner, box(c, outerFace - dir * 80, outerFace - dir * 50, v - 400, v + 400, ROLE)];
    default:
      return [inner];
  }
}

/** Kování pole v půdorysu (prázdné, když pole kliku nemá). */
export function planHardware(c: Ctx, sp: ShapedPanel, d1: number): Primitive[] {
  const h = c.p.type.hardware.handle;
  const op = sp.panel.op;
  if (h === 'none' || !(turnsSideways(op) || slides(op))) return [];
  if (op === 'door') return door(c, sp, d1);
  const { x } = handleAt(c.p, sp);
  if (slides(op)) return [box(c, x - 15, x + 15, d1, d1 + 40, ROLE)];
  return [box(c, x - 10, x + 10, d1, d1 + 60, ROLE)];
}
