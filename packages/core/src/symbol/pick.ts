// Značka pod kurzorem v půdorysu (návrh Značky 2D, Z1): klik do obdélníku kolem kresby kusu vybere značku.
// Jen viditelné a nezamčené kusy podlaží pohledu; poslední vložená (kreslí se navrch) první.
import type { Id } from '../ids/index.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import { symbolBounds, visibleSymbols } from './draw.ts';

export function symbolsAt(m: Model, view: View, p: Vec2): Id[] {
  return visibleSymbols(m, view, { kind: 'storey', storeyId: view.storeyId })
    .filter((s) => !s.locked)
    .filter((s) => {
      const b = symbolBounds(m, s, view.scale);
      return !!b && p.x >= b.min.x && p.x <= b.max.x && p.y >= b.min.y && p.y <= b.max.y;
    })
    .map((s) => s.id)
    .reverse();
}
