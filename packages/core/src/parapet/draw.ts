// Oplechování v půdorysu (STAV-plocha-strecha P2, akceptační list 4; návrh 4 – výkres střechy): obrys desky
// plechu s přesahy za líce. Odvozená kresba stěny (nic se neukládá, základ 4); pero, barvu a typ čáry dává
// položka wall.coping (funkce grafiky, základ 11).
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { Wall } from '../wall/types.ts';
import { copingShape } from './coping.ts';

export function drawCoping(model: Model, wall: Wall, g: ElementGraphics): Primitive[] {
  if (!wall.coping) return [];
  const item = g.item('wall.coping');
  const s = item ? copingShape(model, wall) : null;
  const plate = s?.prisms[0];
  if (!item || !plate) return [];
  return [
    {
      kind: 'line',
      points: plate.quad,
      closed: true,
      stroke: item.stroke,
      source: { elementId: wall.id, role: 'oplechování' },
    },
  ];
}
