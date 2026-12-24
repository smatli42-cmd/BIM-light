// Situace na výkrese (navrh-situace 6.7): uvedení zdroje je v legendě toho pohledu. Bez legendy na stejném výkrese ho
// nese pohled sám, takže z výkresu nezmizí nikdy.
import type { Drawing } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { legendView } from '../schedule/source-site-legend.ts';
import { SITE_ROLE } from '../site-plan/corner.ts';
import type { Sheet, SheetDrawing } from './types.ts';

/** Legendy situací na výkrese: id pohledu → kresba s legendou. */
export function legendOf(m: Model, sheet: Sheet, viewId: string): SheetDrawing | undefined {
  return sheet.drawings.find((d) => {
    const def = d.source.kind === 'schedule' ? m.schedules[d.source.id] : undefined;
    return def?.source === 'site-legend' && legendView(m, def)?.id === viewId;
  });
}

const cut = new WeakMap<Drawing, Drawing>();

/** Kresba pohledu bez vlastního uvedení zdroje, když ho na výkrese nese legenda. */
export function withoutOwnCredit(m: Model, sheet: Sheet, d: SheetDrawing, content: Drawing | null) {
  const site = d.source.kind === 'view' && m.views[d.source.id]?.kind === 'site';
  const legend = site && content ? legendOf(m, sheet, d.source.id) : undefined;
  // Oříznutá legenda by mohla zdroj schovat.
  if (!content || !legend || legend.crop) return content;
  const known = cut.get(content);
  if (known) return known;
  const primitives = content.primitives.filter(
    ({ source: s }) => s.role !== SITE_ROLE.credit && s.elementId !== SITE_ROLE.creditPad,
  );
  const out = { ...content, primitives };
  cut.set(content, out);
  return out;
}
