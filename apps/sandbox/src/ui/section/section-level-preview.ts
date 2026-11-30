// Náhled výškové kóty v okně řezu (přesunuto ze section-input.ts, základ 33): čárkovaná úroveň pod kurzorem
// se značkou na myši při nástroji Výšková kóta (praporek / šipka podle nastavení), tažená kóta (u šipky
// hrot stojí a táhne se rameno s hodnotou). U šikmé střechy jde čárkovaná čára po její hranici vrstev.
import {
  arrowDrag,
  drawLevelSymbol,
  type LevelMarker,
  type LevelTarget,
  type Model,
  type Primitive,
  type Section,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { AUX } from '../../render/overlay.ts';

export interface LevelDrag {
  readonly start: Vec2;
  readonly at0: number;
  readonly z: number;
  readonly arrow: boolean;
  readonly moved: boolean;
}

export function levelPreview(
  model: Model,
  sec: Section,
  v: Viewport,
  m: Vec2,
  hover: LevelTarget | null,
  drag: LevelDrag | null,
  marker: LevelMarker = 'flag',
): Primitive[] {
  const g = { ...model.display.baseGraphics, projectionPen: 1 };
  const ghost = (
    x: number,
    z: number,
    o: { below?: boolean; marker?: LevelMarker; rise?: number; side?: 'left' | 'right' },
  ) =>
    drawLevelSymbol(
      { x, z, text: '', below: false, filled: false, ...o },
      model.display.paperSizes,
      sec.scale,
      g,
      { role: 'náhled' },
    );
  if (drag?.moved && drag.arrow)
    return ghost(drag.at0, drag.z, {
      marker: 'arrow',
      ...arrowDrag({ x: drag.at0, z: drag.z }, m, sec.scale),
    });
  if (drag?.moved) return ghost(drag.at0 + m.x - drag.start.x, drag.z, { below: m.y < drag.z });
  if (!hover) return [];
  const pts = hoverPoints(hover, v, m);
  const zAt = hover.zAt;
  const z = zAt?.(m.x) ?? hover.z;
  const line: Primitive = {
    kind: 'line',
    points: pts,
    closed: false,
    stroke: { pen: 1, color: AUX, lineType: 'dashed' },
    source: { role: 'náhled' },
  };
  return [line, ...ghost(m.x, z, { marker })];
}

/** Body čárkované čáry pod kurzorem: šikmá střecha krátký úsek po hranici kolem kurzoru, jinak celá hrana. */
function hoverPoints(hover: LevelTarget, v: Viewport, m: Vec2): Vec2[] {
  const u0 = Number.isFinite(hover.u0) ? hover.u0 : m.x - v.px(200);
  const u1 = Number.isFinite(hover.u1) ? hover.u1 : m.x + v.px(200);
  const zAt = hover.zAt;
  if (!zAt) return [v2(u0, hover.z), v2(u1, hover.z)];
  return [Math.max(u0, m.x - v.px(60)), Math.min(u1, m.x + v.px(60))].map((u) => v2(u, zAt(u) ?? hover.z));
}

const v2 = (x: number, y: number): Vec2 => ({ x, y });
