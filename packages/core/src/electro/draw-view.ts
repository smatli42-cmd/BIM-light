// Elektro prvky v půdorysu pohledu: viditelnost podle vrstvy Elektro (kategorie „electrical“, koncepce 4),
// grafika z funkce pater přepisů (základ 11) – výchozí barva je barva skupiny legendy (patro 1).
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { categoryState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { drawElectroElement } from './draw.ts';
import { electroFacts } from './facts.ts';
import { electroLook } from './look.ts';
import type { ElectroElement } from './types.ts';
import { SLOT_GROUP } from './groups.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import { itemVisibleInView } from '../style/items/view-items.ts';
import { furnitureDevices } from './draw-furniture.ts';

export function drawElectro(m: Model, view: View, log?: SkipLog): Primitive[] {
  if (!categoryState(m.display, view, 'electrical').visible) return [];
  const graphics = (el: ElectroElement, groupId?: string) =>
    resolveGraphics(m.display, view, electroFacts(m, el, groupId));
  // Přístroje v nábytku (J4): dočasné prvky jen pro kresbu; položka kresby je skryje (Rozhodl Code 8).
  const inFurniture = itemVisibleInView(m.display, view, 'electro.inFurniture')
    ? furnitureDevices(m, view.storeyId)
    : [];
  return [...Object.values(m.electroElements ?? {}), ...inFurniture].flatMap(
    each(log, 'electro', (el) => {
      if (el.storeyId !== view.storeyId || el.variant.kind !== 'main') return [];
      // Výústka a dvířka v podhledu do výkresu elektro nepatří (podhledy P7).
      if (m.electroTypes[el.typeId]?.family === 'ceiling') return [];
      const own = m.electroTypes[el.typeId]?.groupId;
      return drawElectroElement(m, el, {
        scale: view.scale,
        look: electroLook(graphics(el)),
        slotStroke: (glyph) => {
          const gid = SLOT_GROUP[glyph];
          return gid && gid !== own ? graphics(el, gid).item('electro.symbol')?.stroke : undefined;
        },
      });
    }),
  );
}
