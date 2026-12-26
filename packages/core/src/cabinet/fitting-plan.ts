// Půdorys háčků, lišty, úchytů a konzolí na zvolené straně desky (menu nábytku E3): obrys při pohledu shora, pod
// dílcem čárkovaně. Kování na přední ploše bez zadané strany se v půdorysu nekreslí, jako dřív.
import type { Primitive } from '../drawing/primitives.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { turnedFittings } from './fitting-clash.ts';
import { fittingBoxes, FITTING_PREFIX } from './fittings.ts';
import { boardBox, boxOutline, type CabinetFrame, type LocalBox } from './frame.ts';
import type { Cabinet } from './types.ts';

const EPS = 0.5;

/** Leží kvádr celý pod některým dílcem? */
const underBoard = (c: Cabinet, k: LocalBox): boolean =>
  c.boards.map(boardBox).some((b) => {
    const x = b.x <= k.x + EPS && b.x + b.dx >= k.x + k.dx - EPS;
    return x && b.y <= k.y + EPS && b.y + b.dy >= k.y + k.dy - EPS && b.z >= k.z + k.dz - EPS;
  });

export function drawFittingsPlan(c: Cabinet, f: CabinetFrame, gx: ElementGraphics): Primitive[] {
  const seen = (gx.item('cabinet.boards') ?? gx.item('cabinet.outline'))?.stroke;
  const hidden = gx.item('cabinet.hidden')?.stroke;
  if (!seen && !hidden) return [];
  return turnedFittings(c).flatMap((x) =>
    fittingBoxes(c, x)
      .flat()
      .flatMap((k): Primitive[] => {
        const stroke = underBoard(c, k) ? hidden : seen;
        const source = { elementId: c.id, role: `kování ${FITTING_PREFIX}${x.id}` };
        return stroke ? [{ kind: 'line', points: boxOutline(f, k), closed: true, stroke, source }] : [];
      }),
  );
}
