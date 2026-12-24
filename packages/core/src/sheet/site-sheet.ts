// Situace na výkrese (navrh-situace 6.7): uvedení zdroje je v legendě toho pohledu. Bez legendy na stejném výkrese ho
// nese pohled sám, takže z výkresu nezmizí nikdy.
import type { Drawing } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { legendView } from '../schedule/source-site-legend.ts';
import { SITE_ROLE } from '../site-plan/corner.ts';
import type { PlacedDrawing } from './compose.ts';
import type { Rect, Size } from './formats.ts';
import type { Sheet, SheetDrawing } from './types.ts';

/** Legendy situací na výkrese: id pohledu → kresba s legendou. */
export function legendOf(m: Model, sheet: Sheet, viewId: string): SheetDrawing | undefined {
  return sheet.drawings.find((d) => {
    const def = d.source.kind === 'schedule' ? m.schedules[d.source.id] : undefined;
    return def?.source === 'site-legend' && legendView(m, def)?.id === viewId;
  });
}

const cut = new WeakMap<Drawing, Drawing>();

type Placed = Pick<PlacedDrawing, 'drawing' | 'content' | 'rect'>;

const meet = (a: Rect, b: Rect) =>
  a.x < b.x + b.w - 1 && a.x + a.w > b.x + 1 && a.y < b.y + b.h - 1 && a.y + a.h > b.y + 1;

/** Je legenda celá vidět? Neoříznutá, na papíře, mimo razítko a žádná pozdější kresba ji nepřekrývá. */
function inPlainSight(legend: Placed, all: readonly Placed[], size: Size, block: Rect): boolean {
  const { x, y, w, h } = legend.rect;
  const onPaper = x > -1 && y > -1 && x + w < size.width + 1 && y + h < size.height + 1;
  const above = [block, ...all.slice(all.indexOf(legend) + 1).map((p) => p.rect)];
  return !!legend.content && !legend.drawing.crop && onPaper && !above.some((r) => meet(r, legend.rect));
}

/** Kresba pohledu bez vlastního uvedení zdroje, když ho na výkrese nese viditelná legenda. */
export function withoutOwnCredit<P extends Placed>(
  m: Model,
  sheet: Sheet,
  p: P,
  on: { all: readonly P[]; size: Size; block: Rect },
): P {
  const { source } = p.drawing;
  const { content } = p;
  if (!content || source.kind !== 'view' || m.views[source.id]?.kind !== 'site') return p;
  const id = legendOf(m, sheet, source.id)?.id;
  const legend = on.all.find((x) => x.drawing.id === id);
  if (!legend || !inPlainSight(legend, on.all, on.size, on.block)) return p;
  const known = cut.get(content);
  if (known) return { ...p, content: known };
  const primitives = content.primitives.filter(
    ({ source: s }) => s.role !== SITE_ROLE.credit && s.elementId !== SITE_ROLE.creditPad,
  );
  const out = { ...content, primitives };
  cut.set(content, out);
  return { ...p, content: out };
}
